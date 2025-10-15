import { contextBridge, ipcRenderer } from 'electron';
import { Book, ChatMessage } from './services/supabase.service';

/**
 * Preload script
 * Exposes safe API to renderer process
 */
contextBridge.exposeInMainWorld('electronAPI', {
  // Get current book data
  getBook: (): Promise<Book> => ipcRenderer.invoke('get-book'),

  // Send a chat message
  sendMessage: (message: string, currentPage?: number): Promise<string> =>
    ipcRenderer.invoke('send-message', message, currentPage),

  // Get chat history
  getChatHistory: (): Promise<ChatMessage[]> =>
    ipcRenderer.invoke('get-chat-history'),

  // Update reading progress
  updateProgress: (page: number): Promise<void> =>
    ipcRenderer.invoke('update-progress', page),

  // Create new thread (new conversation)
  createNewThread: (): Promise<string> =>
    ipcRenderer.invoke('create-new-thread'),

  // File system operations
  readFile: (filePath: string): Promise<string> =>
    ipcRenderer.invoke('read-file', filePath),

  writeFile: (filePath: string, content: string): Promise<void> =>
    ipcRenderer.invoke('write-file', filePath, content),

  ensureDir: (dirPath: string): Promise<void> =>
    ipcRenderer.invoke('ensure-dir', dirPath),

  fileExists: (filePath: string): Promise<boolean> =>
    ipcRenderer.invoke('file-exists', filePath),

  // Preview integration - Listen for clipboard text from CMD+L
  onAddTextToChat: (callback: (text: string) => void) => {
    ipcRenderer.on('add-text-to-chat', (_, text) => callback(text));
  },

  // Listen for notifications
  onShowNotification: (callback: (notification: { type: string; message: string }) => void) => {
    ipcRenderer.on('show-notification', (_, notification) => callback(notification));
  },
});

// Type definitions for renderer
export interface ElectronAPI {
  getBook: () => Promise<Book>;
  sendMessage: (message: string, currentPage?: number) => Promise<string>;
  getChatHistory: () => Promise<ChatMessage[]>;
  updateProgress: (page: number) => Promise<void>;
  createNewThread: () => Promise<string>;
  readFile: (filePath: string) => Promise<string>;
  writeFile: (filePath: string, content: string) => Promise<void>;
  ensureDir: (dirPath: string) => Promise<void>;
  fileExists: (filePath: string) => Promise<boolean>;
  onAddTextToChat: (callback: (text: string) => void) => void;
  onShowNotification: (callback: (notification: { type: string; message: string }) => void) => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

