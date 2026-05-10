import { useEffect, useRef } from 'react';
import { ScrollArea } from './ui/scroll-area';
import { ChatBubble, SystemMessageItem, FileNoticeItem } from './MessageBubble';
import type { ChatMessage, SystemMessage, FileInfo } from '../types';

type MessageItem = ChatMessage | SystemMessage | { type: 'file-notice'; file: FileInfo };

interface ChatAreaProps {
  messages: MessageItem[];
  myId: string | null;
  onOpenFilePanel: () => void;
}

export default function ChatArea({ messages, myId, onOpenFilePanel }: ChatAreaProps) {
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Auto-scroll to bottom when new messages arrive
    if (viewportRef.current) {
      const el = viewportRef.current;
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }
  }, [messages]);

  return (
    <ScrollArea className="flex-1">
      <div ref={viewportRef} className="p-4 space-y-1.5">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-20 text-muted-foreground">
            <span className="text-5xl mb-4">📡</span>
            <h2 className="text-lg font-semibold text-foreground mb-1">LAN Share</h2>
            <p className="text-sm">欢迎！在此聊天和分享文件</p>
            <p className="text-xs text-primary mt-2">在左侧输入昵称后开始聊天</p>
          </div>
        ) : (
          messages.map((msg, i) => {
            if (msg.type === 'system') {
              return <SystemMessageItem key={i} text={msg.text} />;
            }
            if (msg.type === 'file-notice') {
              return <FileNoticeItem key={i} file={msg.file} onClick={onOpenFilePanel} />;
            }
            return (
              <ChatBubble
                key={i}
                message={msg}
                isOwn={msg.id === myId}
              />
            );
          })
        )}
      </div>
    </ScrollArea>
  );
}
