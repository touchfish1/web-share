import { Users, FileBox, Copy, Check } from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { useState } from 'react';

interface HeaderProps {
  serverUrl: string;
  userCount: number;
  onToggleFiles: () => void;
}

export default function Header({ serverUrl, userCount, onToggleFiles }: HeaderProps) {
  const [copied, setCopied] = useState(false);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(serverUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  return (
    <header className="flex items-center justify-between px-4 h-14 border-b bg-card shrink-0">
      <div className="flex items-center gap-3">
        <span className="text-2xl">📡</span>
        <div>
          <h1 className="font-semibold text-sm">LAN Share</h1>
          <button
            onClick={copyUrl}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            {serverUrl || '连接中...'}
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant="secondary" className="gap-1">
          <Users className="h-3 w-3" />
          {userCount} 在线
        </Badge>
        <Button variant="ghost" size="icon" onClick={onToggleFiles} title="文件列表">
          <FileBox className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
