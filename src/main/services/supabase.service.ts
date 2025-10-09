import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Book record in database
 */
export interface Book {
  id: string;
  file_hash: string;
  file_path: string;
  file_name: string;
  file_type: 'pdf' | 'epub' | 'txt';
  title: string | null;
  author: string | null;
  assistant_id: string;
  vector_store_id: string;
  thread_id: string;
  openai_file_id: string;
  current_page: number;
  total_pages: number | null;
  created_at: string;
  last_opened: string;
}

/**
 * Chat message record
 */
export interface ChatMessage {
  id: string;
  book_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

/**
 * New book data (for insertion)
 */
export interface NewBook {
  file_hash: string;
  file_path: string;
  file_name: string;
  file_type: 'pdf' | 'epub' | 'txt';
  title?: string;
  author?: string;
  assistant_id: string;
  vector_store_id: string;
  thread_id: string;
  openai_file_id: string;
  total_pages?: number;
}

/**
 * Supabase Service
 * Handles all database operations
 */
export class SupabaseService {
  private client: SupabaseClient;

  constructor(supabaseUrl: string, supabaseKey: string) {
    this.client = createClient(supabaseUrl, supabaseKey);
  }

  /**
   * Check if a book exists by file hash
   */
  async findBookByHash(fileHash: string): Promise<Book | null> {
    const { data, error } = await this.client
      .from('books')
      .select('*')
      .eq('file_hash', fileHash)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No rows found
        return null;
      }
      throw error;
    }

    return data;
  }

  /**
   * Create a new book record
   */
  async createBook(book: NewBook): Promise<Book> {
    const { data, error } = await this.client
      .from('books')
      .insert([book])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Update book's current page
   */
  async updateCurrentPage(bookId: string, page: number): Promise<void> {
    const { error } = await this.client
      .from('books')
      .update({ current_page: page })
      .eq('id', bookId);

    if (error) throw error;
  }

  /**
   * Update book's last opened timestamp
   */
  async updateLastOpened(bookId: string): Promise<void> {
    const { error } = await this.client
      .from('books')
      .update({ last_opened: new Date().toISOString() })
      .eq('id', bookId);

    if (error) throw error;
  }

  /**
   * Get all chat messages for a book
   */
  async getChatMessages(bookId: string): Promise<ChatMessage[]> {
    const { data, error } = await this.client
      .from('chat_messages')
      .select('*')
      .eq('book_id', bookId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  /**
   * Add a chat message
   */
  async addChatMessage(
    bookId: string,
    role: 'user' | 'assistant',
    content: string
  ): Promise<ChatMessage> {
    const { data, error } = await this.client
      .from('chat_messages')
      .insert([
        {
          book_id: bookId,
          role,
          content,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Get all books ordered by last opened
   */
  async getAllBooks(): Promise<Book[]> {
    const { data, error } = await this.client
      .from('books')
      .select('*')
      .order('last_opened', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Update book's file path (when file is moved)
   */
  async updateFilePath(bookId: string, filePath: string, fileName: string): Promise<void> {
    const { error } = await this.client
      .from('books')
      .update({ 
        file_path: filePath,
        file_name: fileName 
      })
      .eq('id', bookId);

    if (error) throw error;
  }

  /**
   * Update book's thread ID (for new conversations)
   */
  async updateThreadId(bookId: string, threadId: string): Promise<void> {
    const { error } = await this.client
      .from('books')
      .update({ thread_id: threadId })
      .eq('id', bookId);

    if (error) throw error;
  }

  /**
   * Delete a book and all associated data
   */
  async deleteBook(bookId: string): Promise<void> {
    const { error } = await this.client.from('books').delete().eq('id', bookId);

    if (error) throw error;
  }
}

