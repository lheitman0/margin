
-- ===============================================================_
-- Run this in your Supabase SQL Editor to set up the database 
-- ===============================================================


-- ============================================
-- BOOKS TABLE
-- Stores book metadata and OpenAI resource IDs
-- ============================================
CREATE TABLE books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- File identification
  file_hash TEXT UNIQUE NOT NULL,  -- SHA-256 hash for duplicate detection
  file_path TEXT NOT NULL,         -- Original path on user's disk (e.g., ~/Documents/book.pdf)
  file_name TEXT NOT NULL,         -- Original filename (e.g., "My Book.pdf")
  file_type TEXT NOT NULL,         -- 'pdf', 'epub', or 'txt'
  
  -- Book metadata
  title TEXT,                      -- Extracted or derived from filename
  author TEXT,                     -- Extracted from file metadata (if available)
  
  -- OpenAI resource IDs
  assistant_id TEXT NOT NULL,      -- OpenAI Assistant ID
  vector_store_id TEXT NOT NULL,   -- OpenAI Vector Store ID
  thread_id TEXT NOT NULL,         -- OpenAI Thread ID (for conversations)
  openai_file_id TEXT NOT NULL,    -- OpenAI File ID (uploaded file)
  
  -- Reading progress
  current_page INTEGER DEFAULT 0,  -- Last reading position
  total_pages INTEGER,             -- Total pages (if known)
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_opened TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast hash lookups (duplicate detection)
CREATE INDEX idx_books_file_hash ON books(file_hash);

-- Index for recent books queries
CREATE INDEX idx_books_last_opened ON books(last_opened DESC);


-- ============================================
-- CHAT MESSAGES TABLE
-- Stores conversation history per book
-- ============================================
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  
  role TEXT NOT NULL,              -- 'user' or 'assistant'
  content TEXT NOT NULL,           -- Message content
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fetching messages by book
CREATE INDEX idx_chat_messages_book_id ON chat_messages(book_id);

-- Index for chronological message ordering
CREATE INDEX idx_chat_messages_created_at ON chat_messages(created_at);

-- Composite index for efficient book + time queries
CREATE INDEX idx_chat_messages_book_time ON chat_messages(book_id, created_at DESC);


-- ============================================
-- CONTEXT ITEMS TABLE (Phase 2)
-- Stores highlighted passages for chat context
-- ============================================
CREATE TABLE context_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  
  text TEXT NOT NULL,              -- Selected passage text
  page_number INTEGER,             -- Page where selection was made
  location_offset INTEGER,         -- Character offset in book
  
  is_active BOOLEAN DEFAULT true,  -- Whether still in active context
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fetching context by book
CREATE INDEX idx_context_items_book_id ON context_items(book_id);

-- Index for filtering active context items
CREATE INDEX idx_context_items_active ON context_items(book_id, is_active) WHERE is_active = true;


-- ============================================
-- HELPER FUNCTIONS (Optional)
-- ============================================

-- Function to update last_opened timestamp
CREATE OR REPLACE FUNCTION update_book_last_opened()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE books 
  SET last_opened = NOW() 
  WHERE id = NEW.book_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update last_opened when new chat message is added
CREATE TRIGGER trigger_update_last_opened
AFTER INSERT ON chat_messages
FOR EACH ROW
EXECUTE FUNCTION update_book_last_opened();


-- ============================================
-- COMMENTS
-- ============================================

COMMENT ON TABLE books IS 'Stores book metadata and links to OpenAI resources (assistant, vector store, thread)';
COMMENT ON TABLE chat_messages IS 'Conversation history between user and AI assistant per book';
COMMENT ON TABLE context_items IS 'User-highlighted passages added as active context for chat (Phase 2)';

COMMENT ON COLUMN books.file_hash IS 'SHA-256 hash of file content for duplicate detection';
COMMENT ON COLUMN books.file_path IS 'Original file location on user disk (not copied)';
COMMENT ON COLUMN books.assistant_id IS 'OpenAI Assistant ID with file_search capability';
COMMENT ON COLUMN books.vector_store_id IS 'OpenAI Vector Store ID containing book embeddings';
COMMENT ON COLUMN books.thread_id IS 'OpenAI Thread ID for persistent conversation';


-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Uncomment these to verify schema after running:

-- SELECT table_name, column_name, data_type, is_nullable
-- FROM information_schema.columns
-- WHERE table_name IN ('books', 'chat_messages', 'context_items')
-- ORDER BY table_name, ordinal_position;

-- SELECT * FROM books LIMIT 5;
-- SELECT * FROM chat_messages LIMIT 5;
-- SELECT * FROM context_items LIMIT 5;

