const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const dgram = require('dgram');
const os = require('os');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const args = process.argv.slice(2);
const PORT = parseInt(args[0]) || 3000;
const MULTICAST_ADDR = '239.255.250.250';
const MULTICAST_PORT = 8888;
const DISCOVER_TIMEOUT = 1500;

function getLanIp() {
  // Allow manual override via command line: node server.js <port> <ip>
  if (args[1]) return args[1];

  const interfaces = os.networkInterfaces();
  const candidates = [];

  for (const name of Object.keys(interfaces)) {
    // Skip virtual adapters
    if (/vmware|virtualbox|hyper-v|vbox/i.test(name)) continue;

    for (const iface of interfaces[name]) {
      if (iface.family !== 'IPv4' || iface.internal) continue;
      // Skip link-local/APIPA addresses
      if (iface.address.startsWith('169.254.')) continue;
      candidates.push({ name, address: iface.address });
    }
  }

  // Prefer common LAN ranges: 192.168.x.x > 10.x.x.x > 172.x.x.x
  for (const pattern of [/^192\.168\./, /^10\./, /^172\./]) {
    const match = candidates.find(c => pattern.test(c.address));
    if (match) return match.address;
  }

  return candidates.length > 0 ? candidates[0].address : '127.0.0.1';
}

const LAN_IP = getLanIp();
const MY_URL = `http://${LAN_IP}:${PORT}`;
const MY_ID = crypto.randomUUID().slice(0, 8);
const HOSTNAME = os.hostname();

// ─── UDP Discovery ───
const udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
let discoveredServers = [];
let isServer = false;

function printHeader() {
  console.clear();
  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║        LAN Share - 局域网文件聊天        ║');
  console.log('  ╚══════════════════════════════════════════╝');
  console.log('');
}

function printServerUrl(url, isPrimary) {
  if (isPrimary) {
    console.log('  ┌──────────────────────────────────────────┐');
    console.log(`  │  服务器地址: ${url}`);
    console.log('  │                                          │');
    console.log('  │  在同一局域网的其他电脑上打开此地址即可   │');
    console.log('  │  加入聊天和文件共享                       │');
    console.log('  └──────────────────────────────────────────┘');
    console.log('');
    console.log('  🌐 在你的浏览器中打开:');
    console.log(`  ────────────────────────────────────────────`);
    console.log(`     ${url}`);
    console.log(`  ────────────────────────────────────────────`);
    console.log('');
  } else {
    console.log('  ┌──────────────────────────────────────────┐');
    console.log(`  │  检测到已有服务器: ${url}`);
    console.log('  │                                          │');
    console.log('  │  请在你的浏览器中打开此地址加入           │');
    console.log('  └──────────────────────────────────────────┘');
    console.log('');
    console.log('  🌐 在浏览器中打开:');
    console.log(`  ────────────────────────────────────────────`);
    console.log(`     ${url}`);
    console.log(`  ────────────────────────────────────────────`);
    console.log('');
  }
}

udp.on('message', (msg, rinfo) => {
  try {
    const data = JSON.parse(msg.toString());
    if (data.type === 'announce' && data.id !== MY_ID) {
      const existing = discoveredServers.find(s => s.id === data.id);
      if (!existing) {
        discoveredServers.push({ ...data, lastSeen: Date.now() });
        if (isServer) {
          // We're the server, just note it
          console.log(`  📡 发现其他节点: ${data.url} (${data.name})`);
        }
      } else {
        existing.lastSeen = Date.now();
      }
    } else if (data.type === 'discover' && isServer) {
      const response = Buffer.from(JSON.stringify({
        type: 'announce', url: MY_URL, name: HOSTNAME, id: MY_ID
      }));
      udp.send(response, MULTICAST_PORT, rinfo.address);
    }
  } catch (e) {
      console.error('UDP error:', e.message);
    }
});

udp.bind(MULTICAST_PORT, () => {
  udp.addMembership(MULTICAST_ADDR);
  udp.setBroadcast(true);

  // Send discovery request
  const discoverMsg = Buffer.from(JSON.stringify({ type: 'discover' }));
  udp.send(discoverMsg, MULTICAST_PORT, MULTICAST_ADDR);

  // Also broadcast our presence (in case we're the only one)
  setTimeout(() => {
    const msg = Buffer.from(JSON.stringify({
      type: 'announce', url: MY_URL, name: HOSTNAME, id: MY_ID
    }));
    udp.send(msg, MULTICAST_PORT, MULTICAST_ADDR);
  }, 200);

  // After timeout, decide role
  setTimeout(() => {
    const activeServers = discoveredServers.filter(
      s => Date.now() - s.lastSeen < 10000
    );

    printHeader();

    if (activeServers.length === 0) {
      startServer(true);
    } else {
      // Use the first discovered server
      printServerUrl(activeServers[0].url, false);
      // Also start a server so we can serve files to others if needed
      startServer(false);
    }
  }, DISCOVER_TIMEOUT);
});

// Periodically clean up stale servers
setInterval(() => {
  discoveredServers = discoveredServers.filter(
    s => Date.now() - s.lastSeen < 15000
  );
}, 10000);

// ─── HTTP + WebSocket Server ───
function startServer(primary) {
  isServer = true;
  const app = express();
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer });

  // ── Static files (serve React build or vanilla fallback) ──
  const clientDist = path.join(__dirname, 'client', 'dist');
  const publicDir = path.join(__dirname, 'public');
  const staticDir = fs.existsSync(clientDist) ? clientDist : publicDir;
  app.use(express.static(staticDir));

  // ── File storage (in-memory) ──
  const files = new Map();
  let fileIdCounter = 0;

  // ── File upload (raw body parser for all content types) ──
  app.use('/api/upload', express.raw({ type: '*/*', limit: '500mb' }));

  app.post('/api/upload', (req, res) => {
    try {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ error: 'No file data received' });
      }

      const fileName = decodeURIComponent(req.headers['x-filename'] || 'unnamed');
      const fileType = req.headers['content-type'] || 'application/octet-stream';
      const fileSize = parseInt(req.headers['x-filesize']) || req.body.length;

      const id = String(++fileIdCounter);
      const fileInfo = {
        id,
        name: fileName,
        size: fileSize,
        type: fileType,
        data: req.body,
        uploadedBy: decodeURIComponent(req.headers['x-username'] || 'Anonymous'),
        uploadedAt: Date.now(),
      };
      files.set(id, fileInfo);

      // Broadcast to all clients
      const broadcastMsg = JSON.stringify({
        type: 'file-added',
        file: { id, name: fileName, size: fileSize, type: fileType, uploadedBy: fileInfo.uploadedBy, uploadedAt: fileInfo.uploadedAt }
      });
      wss.clients.forEach(client => {
        if (client.readyState === 1) client.send(broadcastMsg);
      });

      res.json({ id, name: fileName, size: fileSize });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'Upload failed' });
    }
  });

  // ── File list ──
  app.get('/api/files', (req, res) => {
    const fileList = [];
    for (const [id, f] of files) {
      fileList.push({ id, name: f.name, size: f.size, type: f.type, uploadedBy: f.uploadedBy, uploadedAt: f.uploadedAt });
    }
    res.json(fileList);
  });

  // ── File download ──
  app.get('/api/files/:id', (req, res) => {
    const file = files.get(req.params.id);
    if (!file) return res.status(404).json({ error: 'File not found' });

    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`);
    res.setHeader('Content-Type', file.type);
    res.setHeader('Content-Length', file.data.length);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(file.data);
  });

  // ── File delete ──
  app.delete('/api/files/:id', (req, res) => {
    const file = files.get(req.params.id);
    if (!file) return res.status(404).json({ error: 'File not found' });
    files.delete(req.params.id);

    const broadcastMsg = JSON.stringify({ type: 'file-removed', id: req.params.id });
    wss.clients.forEach(client => {
      if (client.readyState === 1) client.send(broadcastMsg);
    });
    res.json({ ok: true });
  });

  // ── SPA fallback: serve index.html for non-API routes ──
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
    res.sendFile(path.join(staticDir, 'index.html'));
  });

  // ── WebSocket ──
  const userMap = new Map(); // ws -> { id, name, color }

  function broadcast(data, excludeWs = null) {
    const msg = JSON.stringify(data);
    wss.clients.forEach(client => {
      if (client.readyState === 1 && client !== excludeWs) {
        client.send(msg);
      }
    });
  }

  function broadcastUserList() {
    const users = [];
    userMap.forEach(u => users.push({ id: u.id, name: u.name, color: u.color }));
    broadcast({ type: 'user-list', users });
  }

  function getClientIp(ws) {
    try {
      return ws._socket.remoteAddress;
    } catch { return 'unknown'; }
  }

  wss.on('connection', (ws) => {
    const userId = crypto.randomUUID().slice(0, 8);
    const colors = ['#4fc3f7', '#81c784', '#ffb74d', '#e57373', '#ba68c8', '#4dd0e1', '#aed581', '#ff8a65'];
    const color = colors[Math.floor(Math.random() * colors.length)];

    userMap.set(ws, { id: userId, name: '匿名用户', color });

    // Send welcome message
    ws.send(JSON.stringify({
      type: 'welcome',
      id: userId,
      url: MY_URL,
      color,
    }));

    broadcast({ type: 'system', text: '新用户加入了聊天' });
    broadcastUserList();

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw);
        const user = userMap.get(ws);
        if (!user) return;

        switch (msg.type) {
          case 'set-name': {
            const oldName = user.name;
            user.name = msg.name || '匿名用户';
            broadcast({ type: 'system', text: `${oldName} 改名为 ${user.name}` });
            broadcastUserList();
            break;
          }
          case 'chat': {
            if (!msg.text || !msg.text.trim()) return;
            broadcast({
              type: 'chat',
              id: userId,
              name: user.name,
              color: user.color,
              text: msg.text.trim(),
              time: Date.now(),
            });
            break;
          }
        }
      } catch (e) {
          console.error('WebSocket message error:', e.message);
        }
    });

    ws.on('close', () => {
      const user = userMap.get(ws);
      if (user) {
        broadcast({ type: 'system', text: `${user.name} 离开了聊天` });
      }
      userMap.delete(ws);
      broadcastUserList();
    });

    // ── WebSocket server error handling ──
    wss.on('error', (err) => {
      console.error('WebSocket server error:', err.message);
    });
  });

  // ── HTTP server error handling ──
  httpServer.on('error', (err) => {
    console.error('HTTP server error:', err.message);
  });

  // ── Start HTTP server ──
  httpServer.listen(PORT, '0.0.0.0', () => {
    if (primary) {
      printServerUrl(MY_URL, true);
      console.log('  👥 等待其他用户加入...');
      console.log('');
    }
  });
}
