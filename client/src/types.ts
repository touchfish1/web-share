export interface User {
  id: string;
  name: string;
  color: string;
}

export interface ChatMessage {
  type: 'chat';
  id: string;
  name: string;
  color: string;
  text: string;
  time: number;
}

export interface SystemMessage {
  type: 'system';
  text: string;
}

export interface FileInfo {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedBy: string;
  uploadedAt: number;
}

export interface WelcomeMessage {
  type: 'welcome';
  id: string;
  url: string;
  color: string;
}

export interface UserListMessage {
  type: 'user-list';
  users: User[];
}

export interface FileAddedMessage {
  type: 'file-added';
  file: FileInfo;
}

export interface FileRemovedMessage {
  type: 'file-removed';
  id: string;
}

export type WSMessage =
  | WelcomeMessage
  | UserListMessage
  | ChatMessage
  | SystemMessage
  | FileAddedMessage
  | FileRemovedMessage;
