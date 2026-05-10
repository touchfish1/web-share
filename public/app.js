// ─── State ───
let ws = null;
let myId = null;
let myName = '匿名用户';
let myColor = '#4fc3f7';
let users = [];
let files = [];
let reconnectTimer = null;
let reconnectAttempts = 0;

// ─── DOM ───
const $ = s => document.querySelector(s);
const serverUrl = $('#serverUrl');
const userCount = $('#userCount');
const userList = $('#userList');
const chatArea = $('#chatArea');
const messageInput = $('#messageInput');
const sendBtn = $('#sendBtn');
const nameInput = $('#nameInput');
const nameBtn = $('#nameBtn');
const fileInput = $('#fileInput');
const fileInputPanel = $('#fileInputPanel');
const fileList = $('#fileList');
const filePanel = $('#filePanel');
const btnFiles = $('#btnFiles');
const closeFilePanel = $('#closeFilePanel');
const toast = $('#toast');

// ─── Connect WebSocket ───
function connect() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${protocol}//${location.host}`;

  ws = new WebSocket(url);

  ws.onopen = () => {
    console.log('[WS] Connected');
    reconnectAttempts = 0;
    if (myName !== '匿名用户') {
      ws.send(JSON.stringify({ type: 'set-name', name: myName }));
    }
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      handleMessage(msg);
    } catch (e) {
      console.error('[WS] Parse error:', e);
    }
  };

  ws.onclose = () => {
    console.log('[WS] Disconnected');
    scheduleReconnect();
  };

  ws.onerror = () => {
    console.log('[WS] Error');
    ws.close();
  };
}

function scheduleReconnect() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 10000);
  reconnectAttempts++;
  showToast(`连接断开，${Math.round(delay/1000)}秒后重试...`);
  reconnectTimer = setTimeout(connect, delay);
}

// ─── Message Handler ───
function handleMessage(msg) {
  switch (msg.type) {
    case 'welcome':
      myId = msg.id;
      myColor = msg.color;
      serverUrl.textContent = `🌐 ${msg.url}`;
      serverUrl.title = '点击复制服务器地址';
      serverUrl.onclick = () => {
        navigator.clipboard.writeText(msg.url).then(() => showToast('已复制服务器地址'));
      };
      if (reconnectAttempts > 0) showToast('已重新连接');
      break;

    case 'user-list':
      users = msg.users || [];
      renderUserList();
      break;

    case 'chat':
      addChatMessage(msg);
      break;

    case 'system':
      addSystemMessage(msg.text);
      break;

    case 'file-added':
      files.push(msg.file);
      renderFileList();
      addFileNotice(msg.file);
      break;

    case 'file-removed':
      files = files.filter(f => f.id !== msg.id);
      renderFileList();
      break;
  }
}

// ─── Render Users ───
function renderUserList() {
  userCount.textContent = `👤 ${users.length} 人在线`;
  userList.innerHTML = users.map(u => {
    const isMe = u.id === myId;
    return `<div class="user-item">
      <span class="dot" style="background:${u.color}"></span>
      <span class="name">${escapeHtml(u.name)}</span>
      ${isMe ? '<span class="me-tag">我</span>' : ''}
    </div>`;
  }).join('');
}

// ─── Chat ───
function addSystemMessage(text) {
  const el = document.createElement('div');
  el.className = 'msg-system';
  el.textContent = text;
  chatArea.appendChild(el);
  scrollToBottom();
}

function addChatMessage(msg) {
  // Remove welcome message if present
  const welcome = chatArea.querySelector('.welcome-msg');
  if (welcome) welcome.remove();

  const isMe = msg.id === myId;
  const div = document.createElement('div');
  div.className = `msg-chat${isMe ? ' self' : ''}`;

  const time = new Date(msg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  div.innerHTML = `
    <div class="msg-header">
      <span class="msg-name" style="color:${msg.color}">${escapeHtml(msg.name)}</span>
      <span class="msg-time">${time}</span>
    </div>
    <div class="msg-row">
      <div class="msg-bubble">${escapeHtml(msg.text)}</div>
      <button class="msg-copy-btn" title="复制消息">📋</button>
    </div>
  `;

  const copyBtn = div.querySelector('.msg-copy-btn');
  copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(msg.text).then(() => {
      copyBtn.textContent = '✅';
      setTimeout(() => { copyBtn.textContent = '📋'; }, 1500);
    });
  });

  chatArea.appendChild(div);
  scrollToBottom();
}

function addFileNotice(file) {
  const el = document.createElement('div');
  el.className = 'msg-file-notice';
  const size = formatSize(file.size);
  el.textContent = `📎 ${escapeHtml(file.uploadedBy)} 上传了文件: ${escapeHtml(file.name)} (${size})`;
  el.onclick = () => { btnFiles.click(); };
  el.style.cursor = 'pointer';
  chatArea.appendChild(el);
  scrollToBottom();
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    chatArea.scrollTop = chatArea.scrollHeight;
  });
}

function sendMessage() {
  const text = messageInput.value.trim();
  if (!text) return;

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'chat', text }));
    messageInput.value = '';
    messageInput.focus();
  }
}

messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
sendBtn.addEventListener('click', sendMessage);

// ─── Name ───
function setName() {
  const name = nameInput.value.trim() || '匿名用户';
  myName = name;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'set-name', name }));
  }
  showToast(`昵称已设为: ${name}`);
}

nameBtn.addEventListener('click', setName);
nameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') setName();
});

// ─── File Upload ───
async function uploadFile(file) {
  if (!file) return;

  showToast(`正在上传: ${file.name}...`);

  try {
    const resp = await fetch('/api/upload', {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name),
        'X-Filesize': String(file.size),
        'X-Username': encodeURIComponent(myName),
      },
      body: await file.arrayBuffer(),
    });

    if (resp.ok) {
      const result = await resp.json();
      showToast(`✅ 上传成功: ${result.name}`);
    } else {
      showToast(`❌ 上传失败: ${resp.statusText}`);
    }
  } catch (e) {
    showToast(`❌ 上传出错: ${e.message}`);
  }
}

fileInput.addEventListener('change', (e) => {
  for (const file of e.target.files) uploadFile(file);
  e.target.value = '';
});

fileInputPanel.addEventListener('change', (e) => {
  for (const file of e.target.files) uploadFile(file);
  e.target.value = '';
});

// ─── File List ───
function formatSize(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let size = bytes;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }
  return `${size.toFixed(i > 0 ? 1 : 0)} ${units[i]}`;
}

function getFileIcon(name, type) {
  if (type.startsWith('image/')) return '🖼️';
  if (type.startsWith('video/')) return '🎬';
  if (type.startsWith('audio/')) return '🎵';
  if (type.includes('pdf')) return '📄';
  if (type.includes('zip') || type.includes('rar') || type.includes('tar')) return '📦';
  if (type.includes('word') || name.endsWith('.doc') || name.endsWith('.docx')) return '📝';
  if (type.includes('excel') || name.endsWith('.xls') || name.endsWith('.xlsx')) return '📊';
  if (type.includes('text') || name.endsWith('.txt')) return '📃';
  return '📎';
}

function renderFileList() {
  if (files.length === 0) {
    fileList.innerHTML = '<div style="text-align:center;padding:40px 16px;color:var(--text2);font-size:13px;">暂无共享文件</div>';
    return;
  }

  fileList.innerHTML = files.map(f => {
    const icon = getFileIcon(f.name, f.type);
    const size = formatSize(f.size);
    const time = new Date(f.uploadedAt).toLocaleString();
    return `<div class="file-item">
      <span class="file-icon">${icon}</span>
      <div class="file-info">
        <div class="file-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</div>
        <div class="file-meta">${size} · ${escapeHtml(f.uploadedBy)} · ${time}</div>
      </div>
      <a class="file-dl-btn" href="/api/files/${f.id}" download="${escapeHtml(f.name)}">下载</a>
    </div>`;
  }).join('');
}

// ─── File Panel Toggle ───
btnFiles.addEventListener('click', () => {
  filePanel.classList.toggle('hidden');
  if (!filePanel.classList.contains('hidden')) {
    // Refresh file list from server
    fetch('/api/files').then(r => r.json()).then(data => {
      files = data;
      renderFileList();
    }).catch(() => {});
  }
});

closeFilePanel.addEventListener('click', () => {
  filePanel.classList.add('hidden');
});

// ─── Toast ───
let toastTimer = null;

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

// ─── Helpers ───
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ─── Init ───
connect();
