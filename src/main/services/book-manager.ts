import * as path from 'path';
import * as fs from 'fs';
import { OpenAIService } from './openai.service';
import { SupabaseService, Book } from './supabase.service';
import { hashFile, validateFile, getFileType } from '../utils/file-hash';
import { LoadingAnimation, logStep } from '../utils/ascii-art';

/**
 * Book Manager
 * Orchestrates book import, assistant creation, and lifecycle
 */
interface AssistantConfig {
  model: string;
  temperature: number;
  systemInstructions: string;
}

export class BookManager {
  private openaiService: OpenAIService;
  private supabaseService: SupabaseService;
  private loader: LoadingAnimation;

  constructor(openaiApiKey: string, supabaseUrl: string, supabaseKey: string) {
    this.openaiService = new OpenAIService(openaiApiKey);
    this.supabaseService = new SupabaseService(supabaseUrl, supabaseKey);
    this.loader = new LoadingAnimation();
  }

  /**
   * Load assistant configuration
   */
  private loadConfig(): AssistantConfig {
    const configPath = path.join(process.cwd(), 'assistant.config.json');
    
    try {
      const configFile = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(configFile);
    } catch (error) {
      console.warn('Could not load assistant.config.json, using defaults');
      return {
        model: 'gpt-4-turbo-preview',
        temperature: 0.7,
        systemInstructions: 'You are a helpful reading companion assistant. The user is reading "{bookTitle}" which has been uploaded to your knowledge base. Your role is to:\n\n- Answer questions about the book\'s content\n- Explain difficult concepts or passages\n- Provide context and analysis\n- Help with comprehension and deeper understanding\n\nAlways use the file_search tool to find relevant information from the book before answering. Be concise but thorough. Use the book\'s actual content to support your answers. If you\'re unsure about something, say so rather than guessing.'
      };
    }
  }

  /**
   * Import a book - either load existing or create new assistant
   */
  async importBook(filePath: string): Promise<Book> {
    this.loader.showLogo();
    console.log();

    try {
      // Step 1: Validate file
      logStep('Validating file', filePath);
      validateFile(filePath);
      
      const fileType = getFileType(filePath);
      if (!fileType) {
        throw new Error(
          'Unsupported file type. Please use .pdf, .epub, or .txt files.'
        );
      }

      const fileName = path.basename(filePath);
      this.loader.success(`File validated: ${fileName} (${fileType})`);

      // Step 2: Hash file to check for duplicates
      logStep('Computing file hash', 'Checking if book already exists...');
      const fileHash = await hashFile(filePath);
      this.loader.success(`Hash computed: ${fileHash.substring(0, 16)}...`);

      // Step 3: Check if book already exists
      logStep('Checking database', 'Looking for existing book...');
      const existingBook = await this.supabaseService.findBookByHash(fileHash);

      if (existingBook) {
        this.loader.success('Book found in database!');
        this.loader.info('Using existing assistant and vector store');
        
        // Update file path if it changed (book moved to new location)
        if (existingBook.file_path !== filePath) {
          this.loader.info(`Updating file path: ${fileName}`);
          await this.supabaseService.updateFilePath(existingBook.id, filePath, fileName);
          existingBook.file_path = filePath;
          existingBook.file_name = fileName;
        }
        
        console.log();
        console.log(`Title: ${existingBook.title || fileName}`);
        console.log(`Book ID: ${existingBook.id}`);
        console.log(`Assistant ID: ${existingBook.assistant_id}`);
        console.log();
        this.loader.success('Ready to open!');
        
        // Update last opened timestamp
        await this.supabaseService.updateLastOpened(existingBook.id);
        
        return existingBook;
      }

      // Step 4: New book - create assistant
      this.loader.info('New book detected - setting up AI assistant...');
      console.log();

      // Extract title from filename (remove extension)
      const title = fileName.replace(/\.[^/.]+$/, '');

      // Upload file to OpenAI
      this.loader.start('Uploading book to OpenAI');
      const openaiFileId = await this.openaiService.uploadFile(filePath);
      this.loader.stop('Book uploaded');

      // Create vector store
      this.loader.start('Creating vector store');
      const vectorStoreId = await this.openaiService.createVectorStore(
        `${title} - Vector Store`
      );
      this.loader.stop('Vector store created');

      // Add file to vector store (THE SLOW STEP)
      this.loader.start('Processing book for AI search (this may take a minute)');
      await this.openaiService.addFilesToVectorStore(vectorStoreId, [
        openaiFileId,
      ]);
      this.loader.stop('Book processed and indexed');

      // Create assistant
      this.loader.start('Creating AI assistant');
      const config = this.loadConfig();
      const instructions = config.systemInstructions.replace('{bookTitle}', title);
      
      const assistantId = await this.openaiService.createAssistant({
        name: `${title} - Reading Companion`,
        instructions,
        model: config.model,
        vectorStoreId,
      });
      this.loader.stop('Assistant created');

      // Create thread for conversations
      this.loader.start('Setting up conversation thread');
      const threadId = await this.openaiService.createThread();
      this.loader.stop('Thread ready');

      // Save to database
      logStep('Saving to database', 'Storing book metadata...');
      const book = await this.supabaseService.createBook({
        file_hash: fileHash,
        file_path: filePath,
        file_name: fileName,
        file_type: fileType,
        title,
        assistant_id: assistantId,
        vector_store_id: vectorStoreId,
        thread_id: threadId,
        openai_file_id: openaiFileId,
      });

      this.loader.success('Book saved to database');
      console.log();
      console.log(`Title: ${book.title}`);
      console.log(`Book ID: ${book.id}`);
      console.log(`Assistant ID: ${book.assistant_id}`);
      console.log();
      this.loader.success('All set! Opening book...');
      console.log();

      return book;
    } catch (error) {
      this.loader.stop();
      this.loader.error(
        `Failed to import book: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
      throw error;
    }
  }

  /**
   * Send a chat message and get response
   */
  async sendChatMessage(
    book: Book,
    message: string,
    currentPage?: number
  ): Promise<string> {
    // Save user message
    await this.supabaseService.addChatMessage(book.id, 'user', message);

    // Get AI response
    const response = await this.openaiService.sendMessage({
      threadId: book.thread_id,
      assistantId: book.assistant_id,
      message,
      currentPage,
    });

    // Save assistant response
    await this.supabaseService.addChatMessage(book.id, 'assistant', response);

    return response;
  }

  /**
   * Get chat history for a book
   */
  async getChatHistory(bookId: string) {
    return this.supabaseService.getChatMessages(bookId);
  }

  /**
   * Update current reading page
   */
  async updateProgress(bookId: string, page: number) {
    return this.supabaseService.updateCurrentPage(bookId, page);
  }

  /**
   * Create a new thread for a book (new conversation)
   */
  async createNewThread(book: Book): Promise<string> {
    console.log('Creating new conversation thread...');
    
    // Create new thread with OpenAI
    const newThreadId = await this.openaiService.createThread();
    
    // Update book record with new thread
    await this.supabaseService.updateThreadId(book.id, newThreadId);
    
    console.log(`New thread created: ${newThreadId}`);
    return newThreadId;
  }
}

