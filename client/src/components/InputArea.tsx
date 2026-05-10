import { useState, useRef } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Paperclip, Send, Loader2 } from 'lucide-react';

interface InputAreaProps {
  myName: string;
  onSendMessage: (text: string) => void;
  onUploadFile: (file: File) => void;
}

export default function InputArea({ myName, onSendMessage, onUploadFile }: InputAreaProps) {
  const [text, setText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (let i = 0; i < files.length; i++) {
      onUploadFile(files[i]);
    }
    e.target.value = '';
  };

  return (
    <div className="flex items-center gap-2 px-4 py-3 border-t bg-card shrink-0">
      <input
        type="file"
        ref={fileRef}
        onChange={handleFileChange}
        className="hidden"
        multiple
      />
      <Button
        variant="ghost"
        size="icon"
        onClick={() => fileRef.current?.click()}
        title="上传文件"
        className="text-muted-foreground hover:text-foreground shrink-0"
      >
        <Paperclip className="h-5 w-5" />
      </Button>
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="输入消息..."
        className="flex-1 h-10 rounded-full"
        maxLength={500}
      />
      <Button
        onClick={handleSend}
        size="icon"
        className="rounded-full shrink-0"
        disabled={!text.trim()}
      >
        <Send className="h-4 w-4" />
      </Button>
    </div>
  );
}
