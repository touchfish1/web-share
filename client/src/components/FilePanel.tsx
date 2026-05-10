import { useState, useRef, useCallback } from 'react';
import { Button } from './ui/button';
import { Separator } from './ui/separator';
import { ScrollArea } from './ui/scroll-area';
import { X, Download, Upload, File, FileImage, FileArchive, FileText, Music, Video } from 'lucide-react';
import type { FileInfo } from '../types';

interface FilePanelProps {
  files: FileInfo[];
  visible: boolean;
  onClose: () => void;
  onUploadFile: (file: File) => void;
}

function formatSize(bytes: number): string {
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

function FileIcon({ name, type }: { name: string; type: string }) {
  const className = "h-8 w-8 text-muted-foreground shrink-0";
  if (type.startsWith('image/')) return <FileImage className={className} />;
  if (type.startsWith('video/')) return <Video className={className} />;
  if (type.startsWith('audio/')) return <Music className={className} />;
  if (type.includes('pdf') || name.endsWith('.pdf')) return <FileText className={className} />;
  if (type.includes('zip') || type.includes('rar') || type.includes('tar') || name.endsWith('.7z'))
    return <FileArchive className={className} />;
  return <File className={className} />;
}

export default function FilePanel({ files, visible, onClose, onUploadFile }: FilePanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    for (let i = 0; i < files.length; i++) {
      onUploadFile(files[i]);
    }
    e.target.value = '';
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const droppedFiles = e.dataTransfer.files;
      for (let i = 0; i < droppedFiles.length; i++) {
        onUploadFile(droppedFiles[i]);
      }
    },
    [onUploadFile]
  );

  if (!visible) return null;

  return (
    <aside className="w-72 flex flex-col border-l bg-card shrink-0 animate-slide-in">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <span className="text-sm font-medium">📁 共享文件</span>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* File list */}
      <ScrollArea className="flex-1">
        {files.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 text-sm text-muted-foreground">
            暂无共享文件
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {files.map((f) => (
              <div
                key={f.id}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-accent/50 transition-colors group"
              >
                <FileIcon name={f.name} type={f.type} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm truncate">{f.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {formatSize(f.size)} · {f.uploadedBy}
                  </div>
                </div>
                <a
                  href={`/api/files/${f.id}`}
                  download={f.name}
                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Button variant="secondary" size="icon" className="h-7 w-7">
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                </a>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      <Separator />

      {/* Upload zone */}
      <div
        className={`p-3 transition-colors ${dragging ? 'bg-primary/10' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          type="file"
          ref={fileRef}
          onChange={handleFileChange}
          className="hidden"
          multiple
        />
        <button
          onClick={() => fileRef.current?.click()}
          className={`w-full py-6 rounded-lg border-2 border-dashed text-sm text-muted-foreground hover:text-primary hover:border-primary transition-colors flex flex-col items-center gap-1 ${
            dragging ? 'border-primary text-primary bg-primary/5' : ''
          }`}
        >
          <Upload className="h-5 w-5" />
          <span>点击或拖拽上传</span>
        </button>
      </div>
    </aside>
  );
}
