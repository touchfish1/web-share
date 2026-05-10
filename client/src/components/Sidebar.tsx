import { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import type { User } from '../types';

interface SidebarProps {
  users: User[];
  myId: string | null;
  myName: string;
  onSetName: (name: string) => void;
}

function UserAvatar({ name, color }: { name: string; color: string }) {
  const initial = name.charAt(0).toUpperCase();
  return (
    <div
      className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
      style={{ backgroundColor: color + '30', color }}
    >
      {initial}
    </div>
  );
}

export default function Sidebar({ users, myId, myName, onSetName }: SidebarProps) {
  const [nameInput, setNameInput] = useState('');

  const handleSubmit = () => {
    const name = nameInput.trim();
    if (name) {
      onSetName(name);
      setNameInput('');
    }
  };

  return (
    <aside className="w-56 flex flex-col border-r bg-card shrink-0">
      <div className="px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider border-b">
        在线用户 · {users.length}
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-0.5">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-accent/50 transition-colors"
            >
              <UserAvatar name={user.name} color={user.color} />
              <div className="flex-1 min-w-0">
                <span className="text-sm truncate block">{user.name}</span>
              </div>
              {user.id === myId && (
                <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">我</span>
              )}
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: user.color }}
              />
            </div>
          ))}
        </div>
      </ScrollArea>

      <Separator />

      <div className="p-3 flex gap-2">
        <Input
          placeholder="输入昵称..."
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
          className="h-8 text-xs"
          maxLength={16}
        />
        <Button size="sm" variant="secondary" onClick={handleSubmit} className="h-8 shrink-0">
          修改
        </Button>
      </div>
    </aside>
  );
}
