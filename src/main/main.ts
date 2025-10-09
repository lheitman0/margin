import { app, BrowserWindow, ipcMain } from 'electron';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { BookManager } from './services/book-manager';
import { Book } from './services/supabase.service';

// Load environment variables
dotenv.config();

let mainWindow: BrowserWindow | null = null;
let bookManager: BookManager | null = null;
let currentBook: Book | null = null;

/**
 * Initialize services
 */
function initializeServices() {
  const openaiApiKey = process.env.OPENAI_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLIC_KEY;

  if (!openaiApiKey || !supabaseUrl || !supabaseKey) {
    console.error('Missing required environment variables:');
    if (!openaiApiKey) console.error('  - OPENAI_API_KEY');
    if (!supabaseUrl) console.error('  - SUPABASE_URL');
    if (!supabaseKey) console.error('  - SUPABASE_ANON_KEY (or SUPABASE_PUBLIC_KEY)');
    console.error('\nPlease check your .env file');
    process.exit(1);
  }

  // Debug: Verify which API key is loaded
  console.log('OpenAI API Key loaded:', openaiApiKey.substring(0, 20) + '...');

  bookManager = new BookManager(openaiApiKey, supabaseUrl, supabaseKey);
}

/**
 * Create the main application window
 */
function createWindow(book: Book) {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: `Margin - ${book.title || book.file_name}`,
    show: false, // Don't show until ready
  });

  // Load the React app
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/**
 * Handle book import and launch
 */
async function importAndLaunchBook(filePath: string) {
  if (!bookManager) {
    initializeServices();
  }

  try {
    // Import book (shows loading animation in terminal)
    currentBook = await bookManager!.importBook(filePath);

    // Create window and launch GUI
    createWindow(currentBook);
  } catch (error) {
    console.error('Failed to import book:', error);
    app.quit();
  }
}

/**
 * IPC Handlers for renderer process
 */
function setupIpcHandlers() {
  // Get current book data
  ipcMain.handle('get-book', () => {
    return currentBook;
  });

  // Send chat message
  ipcMain.handle(
    'send-message',
    async (_, message: string, currentPage?: number) => {
      if (!bookManager || !currentBook) {
        throw new Error('Book not loaded');
      }
      return bookManager.sendChatMessage(currentBook, message, currentPage);
    }
  );

  // Get chat history
  ipcMain.handle('get-chat-history', async () => {
    if (!bookManager || !currentBook) {
      throw new Error('Book not loaded');
    }
    return bookManager.getChatHistory(currentBook.id);
  });

  // Update reading progress
  ipcMain.handle('update-progress', async (_, page: number) => {
    if (!bookManager || !currentBook) {
      throw new Error('Book not loaded');
    }
    return bookManager.updateProgress(currentBook.id, page);
  });

  // Create new thread (new conversation)
  ipcMain.handle('create-new-thread', async () => {
    if (!bookManager || !currentBook) {
      throw new Error('Book not loaded');
    }
    const newThreadId = await bookManager.createNewThread(currentBook);
    // Update current book with new thread ID
    currentBook.thread_id = newThreadId;
    return newThreadId;
  });

  // File system operations for renderer
  const fs = require('fs');

  ipcMain.handle('read-file', async (_, filePath: string) => {
    // Read as binary buffer (base64 encoded for transfer)
    const buffer = fs.readFileSync(filePath);
    return buffer.toString('base64');
  });

  ipcMain.handle('write-file', async (_, filePath: string, content: string) => {
    fs.writeFileSync(filePath, content, 'utf-8');
  });

  ipcMain.handle('ensure-dir', async (_, dirPath: string) => {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  });

  ipcMain.handle('file-exists', async (_, filePath: string) => {
    return fs.existsSync(filePath);
  });
}

/**
 * App lifecycle
 */
app.whenReady().then(() => {
  setupIpcHandlers();

  // Get file path from command line arguments
  const args = process.argv.slice(process.defaultApp ? 2 : 1);
  const filePath = args[0];

  if (!filePath) {
    console.error('No file path provided');
    console.log('Usage: margin <path-to-book>');
    console.log('Example: margin ~/Documents/mybook.pdf');
    app.quit();
    return;
  }

  // Import book and launch
  importAndLaunchBook(filePath);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null && currentBook) {
    createWindow(currentBook);
  }
});

