import { app, BrowserWindow, ipcMain, shell, clipboard, globalShortcut } from 'electron';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { BookManager } from './services/book-manager';
import { Book } from './services/supabase.service';

// Load environment variables from the correct location
// In development: project root
// In production: app root (where package.json is)
const envPath = app.isPackaged
  ? path.join(process.resourcesPath, '.env') // Production: look in resources
  : path.join(__dirname, '../../.env'); // Development: look in project root

const envResult = dotenv.config({ path: envPath, override: true }); // Force override system env vars
if (envResult.error) {
  console.error('❌ Error loading .env:', envResult.error.message);
  process.exit(1);
}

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

  bookManager = new BookManager(openaiApiKey, supabaseUrl, supabaseKey);
}

/**
 * Create the main application window
 */
function createWindow(book: Book) {
  // Get screen dimensions
  const { screen } = require('electron');
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

  // Sidebar dimensions
  const sidebarWidth = 450;
  const sidebarHeight = screenHeight;
  const xPosition = screenWidth - sidebarWidth;

  mainWindow = new BrowserWindow({
    width: sidebarWidth,
    height: sidebarHeight,
    x: xPosition,
    y: 0,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: `Margin - ${book.title || book.file_name}`,
    alwaysOnTop: true, // Float over other windows
    resizable: true,   // Allow user to adjust width
    show: false,       // Don't show until ready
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

    // If it's a PDF, open it in Preview
    if (currentBook.file_type === 'pdf') {
      console.log('📄 Opening PDF in Preview...');
      const result = await openPDFInPreview(currentBook.file_path);
      if (result.success) {
        console.log('✅ PDF opened in Preview - Use CMD+C to copy text, then CMD+L to add to chat');
      } else {
        console.error('❌ Failed to open PDF in Preview:', result.error);
      }
    }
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
 * Register global CMD+L shortcut for Preview integration
 */
function setupGlobalShortcuts() {
  // CMD+L: Add clipboard text to chat
  const registered = globalShortcut.register('CommandOrControl+L', () => {
    if (!mainWindow) return;

    const text = clipboard.readText();
    
    if (!text || text.trim().length === 0) {
      // Show notification that clipboard is empty
      mainWindow.webContents.send('show-notification', {
        type: 'warning',
        message: 'Copy text first (CMD+C), then press CMD+L'
      });
      return;
    }

    // Send clipboard text to renderer to add to chat
    mainWindow.webContents.send('add-text-to-chat', text);
    console.log(`📋 CMD+L: Added ${text.length} characters to chat`);
  });

  if (!registered) {
    console.error('❌ Failed to register CMD+L shortcut');
  } else {
    console.log('✅ CMD+L shortcut registered');
  }
}

/**
 * Open PDF in Preview (macOS native app)
 */
async function openPDFInPreview(filePath: string): Promise<{ success: boolean; error?: string }> {
  try {
    // shell.openPath opens file with default application (Preview for PDFs on macOS)
    const result = await shell.openPath(filePath);
    
    if (result) {
      // Non-empty string means error
      return { success: false, error: result };
    }
    
    console.log(`📄 Opened PDF in Preview: ${filePath}`);
    return { success: true };
  } catch (error) {
    console.error('Error opening PDF:', error);
    return {
       success: false,
       error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * App lifecycle
 */
app.whenReady().then(() => {
  setupIpcHandlers();
  setupGlobalShortcuts();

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
  // Unregister all shortcuts
  globalShortcut.unregisterAll();
  
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null && currentBook) {
    createWindow(currentBook);
  }
});

app.on('will-quit', () => {
  // Clean up shortcuts
  globalShortcut.unregisterAll();
});

