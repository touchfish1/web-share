import { useState, useCallback, useEffect } from 'react';
import { Toaster, toast } from 'sonner';
import { useWebSocket } from './hooks/useWebSocket';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import InputArea from './components/InputArea';
import FilePanel from './components/FilePanel';
import type { User, ChatMessage, SystemMessage, FileInfo, WSMessage } from './types';

type MessageItem = ChatMessage | SystemMessage | { type: 'file-notice'; file: FileInfo };

function generateDefaultName(): string {
  const hostname = window.location.hostname;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${hostname}-${rand}`;
}

function loadSavedName(): string {
  const saved = localStorage.getItem('lan-share-username');
  if (saved && saved !== '匿名用户') return saved;
  const name = generateDefaultName();
  localStorage.setItem('lan-share-username', name);
  return name;
}

const STORAGE_KEY_MSGS = 'lan-share-messages';
const MAX_STORED_MSGS = 200;

function loadSavedMessages(): MessageItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MSGS);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export default function App() {
  const [myId, setMyId] = useState<string | null>(null);
  const [myName, setMyName] = useState(loadSavedName);
  const [serverUrl, setServerUrl] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>(loadSavedMessages);
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [showFilePanel, setShowFilePanel] = useState(false);

  const handleMessage = useCallback((msg: WSMessage) => {
    switch (msg.type) {
      case 'welcome':
        setMyId(msg.id);
        setServerUrl(msg.url);
        break;

      case 'user-list':
        setUsers(msg.users);
        break;

      case 'chat':
        setMessages((prev) => [...prev, msg]);
        break;

      case 'system':
        setMessages((prev) => [...prev, msg]);
        break;

      case 'file-added':
        setFiles((prev) => [...prev, msg.file]);
        setMessages((prev) => [
          ...prev,
          { type: 'file-notice', file: msg.file },
        ]);
        break;

      case 'file-removed':
        setFiles((prev) => prev.filter((f) => f.id !== msg.id));
        break;
    }
  }, []);

  const { send, ready } = useWebSocket(handleMessage);

  // Send name when connected
  useEffect(() => {
    if (ready) {
      send({ type: 'set-name', name: myName });
    }
  }, [ready, myName, send]);

  // Persist chat history
  useEffect(() => {
    if (messages.length === 0) return;
    const trimmed = messages.length > MAX_STORED_MSGS
      ? messages.slice(-MAX_STORED_MSGS)
      : messages;
    localStorage.setItem(STORAGE_KEY_MSGS, JSON.stringify(trimmed));
  }, [messages]);

  const handleSetName = (name: string) => {
    setMyName(name);
    localStorage.setItem('lan-share-username', name);
    send({ type: 'set-name', name });
    toast.success(`昵称已设为: ${name}`);
  };

  const handleSendMessage = (text: string) => {
    send({ type: 'chat', text });
  };

  const handleUploadFile = async (file: File) => {
    toast.loading(`上传: ${file.name}...`);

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
        toast.success(`✅ 上传成功: ${result.name}`);
      } else {
        const err = await resp.json().catch(() => ({}));
        toast.error(`❌ 上传失败: ${(err as { error?: string }).error || resp.statusText}`);
      }
    } catch (e) {
      toast.error(`❌ 上传出错: ${(e as Error).message}`);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-background">
      <Toaster
        position="bottom-center"
        theme="dark"
        toastOptions={{
          style: {
            background: 'hsl(var(--card))',
            border: '1px solid hsl(var(--border))',
            color: 'hsl(var(--foreground))',
          },
        }}
      />

      <Header
        serverUrl={serverUrl}
        userCount={users.length}
        onToggleFiles={() => setShowFilePanel((v) => !v)}
      />

      <main className="flex flex-1 overflow-hidden">
        <Sidebar
          users={users}
          myId={myId}
          myName={myName}
          onSetName={handleSetName}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <ChatArea
            messages={messages}
            myId={myId}
            onOpenFilePanel={() => setShowFilePanel(true)}
          />
          <InputArea
            myName={myName}
            onSendMessage={handleSendMessage}
            onUploadFile={handleUploadFile}
          />
        </div>

        <FilePanel
          files={files}
          visible={showFilePanel}
          onClose={() => setShowFilePanel(false)}
          onUploadFile={handleUploadFile}
        />
      </main>
    </div>
  );
}
