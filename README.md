# 📡 LAN Share

A LAN file sharing and chat application with auto-discovery. Share files and chat with devices on the same local network — no configuration needed.

---

**English** · [中文](#中文)

---

## Features

- **Auto-discovery** — Devices on the same LAN find each other automatically via UDP multicast
- **Real-time chat** — Instant messaging with WebSocket
- **File sharing** — Upload, download, and share files with drag-and-drop support
- **No setup** — Just start the server, open the URL in your browser
- **No cloud dependency** — Everything stays on your local network

## Quick start

```bash
# Install dependencies
npm install

# Start server (default port 3000)
npm start
```

Open the printed URL in your browser (or share it with others on the same LAN).

### Client development

```bash
cd client
npm install
npm run dev     # Vite dev server on port 5173
npm run build   # Production build
```

The server serves the built React app from `client/dist/` when available, otherwise falls back to `public/`.

## How it works

1. Each node broadcasts its presence via UDP multicast on `239.255.250.250:8888`
2. The first node on the LAN becomes the primary server
3. Subsequent nodes discover the server and connect as clients
4. Chat and file notifications use WebSocket for real-time delivery
5. Files are stored in memory on the server and downloaded via HTTP

## Tech stack

| Layer | Technology |
|-------|-----------|
| Server | Node.js, Express, ws |
| Client | React 19, TypeScript, TailwindCSS |
| Discovery | UDP multicast |
| Real-time | WebSocket |
| Build | Vite |

---

<h2 id="中文">中文</h2>

## 功能

- **自动发现** — 同一局域网设备通过 UDP 多播自动发现
- **实时聊天** — 基于 WebSocket 的即时消息
- **文件共享** — 支持拖拽上传、下载和分享
- **无需配置** — 启动服务后浏览器打开即可使用
- **无云端依赖** — 所有数据传输在局域网内完成

## 快速开始

```bash
# 安装依赖
npm install

# 启动服务器（默认端口 3000）
npm start
```

在浏览器中打开终端打印的地址，或分享给同一局域网的其他人。

### 客户端开发

```bash
cd client
npm install
npm run dev     # Vite 开发服务器，端口 5173
npm run build   # 生产构建
```

服务器会优先使用 `client/dist/` 中的 React 构建产物，不存在时回退到 `public/` 目录。

## 工作原理

1. 每个节点通过 UDP 多播（`239.255.250.250:8888`）广播自身
2. 局域网中第一个节点成为主服务器
3. 后续节点自动发现服务器并以客户端身份连接
4. 聊天和文件通知通过 WebSocket 实时推送
5. 文件存储在服务器内存中，通过 HTTP 下载

## 技术栈

| 层级 | 技术 |
|------|------|
| 服务端 | Node.js、Express、ws |
| 客户端 | React 19、TypeScript、TailwindCSS |
| 设备发现 | UDP 多播 |
| 实时通信 | WebSocket |
| 构建工具 | Vite |
