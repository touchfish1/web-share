import { useState } from 'react';
import { Copy, Check, ClipboardCopy } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChatMessage, SystemMessage, FileInfo } from '../types';

type MessageItem = ChatMessage | SystemMessage | { type: 'file-notice'; file: FileInfo };

interface MessageBubbleProps {
  message: MessageItem;
  isOwn: boolean;
}

export function SystemMessageItem({ text }: { text: string }) {
  return (
    <div className="flex justify-center py-1">
      <span className="text-xs text-muted-foreground bg-muted/50 px-3 py-1 rounded-full">
        {text}
      </span>
    </div>
  );
}

export function FileNoticeItem({ file, onClick }: { file: FileInfo; onClick: () => void }) {
  const size =
    file.size < 1024
      ? `${file.size} B`
      : file.size < 1024 * 1024
        ? `${(file.size / 1024).toFixed(1)} KB`
        : `${(file.size / 1024 / 1024).toFixed(1)} MB`;

  return (
    <div className="flex justify-center py-1">
      <button
        onClick={onClick}
        className="text-xs text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
      >
        📎 {file.uploadedBy} 上传了 {file.name} ({size})
      </button>
    </div>
  );
}

export function ChatBubble({ message, isOwn }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);

  if (message.type === 'system') {
    return <SystemMessageItem text={message.text} />;
  }

  if (message.type === 'file-notice') {
    return null; // handled above
  }

  const msg = message as ChatMessage;
  const time = new Date(msg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* ignore */ }
  };

  return (
    <div className={cn('flex', isOwn ? 'justify-end' : 'justify-start', 'animate-slide-in')}>
      <div className={cn('max-w-[75%] group', isOwn ? 'items-end' : 'items-start')}>
        {/* Header */}
        <div className={cn('flex items-baseline gap-2 mb-1', isOwn && 'flex-row-reverse')}>
          <span className="text-xs font-semibold" style={{ color: msg.color }}>
            {msg.name}
          </span>
          <span className="text-[10px] text-muted-foreground">{time}</span>
        </div>

        {/* Bubble + Copy button */}
        <div className={cn('flex items-end gap-1.5', isOwn && 'flex-row-reverse')}>
          <div
            className={cn(
              'px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words',
              isOwn
                ? 'bg-primary text-primary-foreground rounded-2xl rounded-br-md'
                : 'bg-muted rounded-2xl rounded-bl-md'
            )}
          >
            {msg.text}
          </div>
          <button
            onClick={copyText}
            className="opacity-0 group-hover:opacity-60 hover:opacity-100! transition-all p-1 rounded hover:bg-accent shrink-0"
            title="复制消息"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
