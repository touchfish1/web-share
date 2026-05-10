# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Server (root)
npm start              # Start server on default port 3000
node server.js 3000    # Start server on specific port

# Client (React)
cd client
npm run dev            # Vite dev server on port 5173
npm run build          # TypeScript check + production build
npm run preview        # Preview production build
```

The server serves `client/dist/` if it exists, otherwise falls back to `public/` (vanilla JS client). Always run `npm run build` in `client/` after modifying React source.

## Architecture

### Server (`server.js`)
- **Express** HTTP server for file upload/download API
- **WebSocket** (`ws`) for real-time chat, user list, and file notifications
- **UDP multicast** auto-discovery: servers announce themselves on `239.255.250.250:8888`, clients auto-detect peers on LAN
- Single-instance: first node on the LAN becomes the primary server, others connect to it
- File storage is in-memory (`Map`), cleared on restart
- Upload limit: 500MB per file

### Client (`client/`)
- **React 19** + **TypeScript** + **TailwindCSS** SPA, built with Vite
- **shadcn/ui**-style components in `client/src/components/ui/`
- WebSocket auto-reconnect with exponential backoff (1s–10s)
- Chat messages saved to localStorage (`lan-share-messages`, max 200)
- Username persisted in localStorage (`lan-share-username`), default format: `{hostname}-{4randomChars}`

### Client structure
```
client/src/
  App.tsx              — Root: state management, WS message dispatch
  main.tsx             — Entry point
  types.ts             — Shared types (User, ChatMessage, WSMessage, etc.)
  hooks/
    useWebSocket.ts    — WS connection with auto-reconnect
  components/
    Header.tsx         — Top bar: server URL copy, user count, file toggle
    Sidebar.tsx        — User list + nickname input
    ChatArea.tsx       — Message list with auto-scroll
    MessageBubble.tsx  — Chat bubble, system message, file notice
    InputArea.tsx      — Message input + file upload trigger
    FilePanel.tsx      — File list with download + drag-and-drop upload
    ui/                — shadcn/ui primitives (button, input, card, etc.)
```

### API endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/upload` | Upload file (raw body, headers: `X-Filename`, `X-Filesize`, `X-Username`) |
| GET | `/api/files` | List uploaded files |
| GET | `/api/files/:id` | Download file |
| DELETE | `/api/files/:id` | Delete file |

### WebSocket messages
| Type | Direction | Description |
|------|-----------|-------------|
| `welcome` | server→client | Assigned ID, server URL, color |
| `user-list` | server→client | Current online users |
| `chat` | bidirectional | Chat message with name, color, timestamp |
| `system` | server→client | System notification (join/leave/rename) |
| `file-added` | server→client | New file uploaded |
| `file-removed` | server→client | File deleted |
| `set-name` | client→server | Change display name |
