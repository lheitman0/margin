<pre>
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║     ███╗   ███╗ █████╗ ██████╗  ██████╗ ██╗███╗   ██╗     ║
║     ████╗ ████║██╔══██╗██╔══██╗██╔════╝ ██║████╗  ██║     ║
║     ██╔████╔██║███████║██████╔╝██║  ███╗██║██╔██╗ ██║     ║
║     ██║╚██╔╝██║██╔══██║██╔══██╗██║   ██║██║██║╚██╗██║     ║
║     ██║ ╚═╝ ██║██║  ██║██║  ██║╚██████╔╝██║██║ ╚████║     ║
║     ╚═╝     ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝ ╚═╝╚═╝  ╚═══╝     ║
║                                                           ║
║            The Terminal Native Reading Companion          ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
</pre>

**The Terminal Native Reading Companion**

A desktop reading app that brings AI-powered insights to your reading experience. Launch books from your terminal, chat with an AI assistant that understands your book's content, and take notes all in one place.

---

## Why Margin?

Reading deeply requires focus, but understanding complex material often requires conversation. Switching from google, to chat-gpt, to a google doc to jot notes creates too much friction for good work. Margin let's you do all 3 in once place: a clean reading interface with OpenAI RAG that actually knows your book and can discuss it with you in real-time.

Unlike traditional reading apps, Margin is:
- **Terminal Native**: Launch any book instantly from your command line
- **Configurable**: Self-hosted with your own API keys and database. Change the system instructions or model in assistant.config.json
- **Local**: Your books stay on your machine, notes are stored locally
- **AI-Powered**: Every book gets its own OpenAI Assistan

---

## What It Does

### Core Features
- **Multi-Format**: Read EPUBs, PDFs, and plain text files
- **AI Chat**: Ask questions, get explanations, discuss themes
- **Notes**: Take notes alongside your reading, with content that auto-saves locally
- **New Chat Threads**: Start fresh conversations when context length is dragging performance
- **Reading Progress**: Your position is automatically saved to Supabase


---

## Setup Instructions

### Prerequisites
- Node.js (v16 or later recommended)
- npm or yarn
- OpenAI API account ([platform.openai.com](https://platform.openai.com))
- Supabase project ([supabase.com](https://supabase.com))

### 1. Clone and Install

```bash
cd margin
npm install
mkdir -p notes
```

### 2. Set Up Supabase Database

1. Create a new project at [supabase.com](https://supabase.com)
2. Go to the SQL Editor in your Supabase dashboard
3. Copy the entire contents of `schema.sql` from this repo
4. Paste and run it in the SQL Editor
5. This creates the `books`, `chat_messages`, and `context_items` tables

### 3. Configure Environment Variables

Create a `.env` file in the project root:

```bash
OPENAI_API_KEY=sk-proj-...

# Supabase credentials (from your project settings)
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 4. Customize Assistant Configuration

Edit `assistant.config.json` to customize your AI assistant:

```json
{
  "model": "gpt-4.1",
  "temperature": 0.7,
  "systemInstructions": "You are a helpful reading companion..."
}
```

### 5. Build and Run

```bash
# Build the app
npm run build

# Launch with a book
npm run dev:main -- ~/path/to/your/book [.pdf || .epub || .txt]
```

And for subsequent runs:

```bash
margin ~/path/to/book.epub
```

---


**First-time import:**
When you open a book for the first time, Margin will:
1. Validate the file 
2. Compute a hash (to track the book even if renamed) 
3. Upload to OpenAI 
4. Create a vector store (indexes the book for AI search) *This may take 30-60 seconds, book size can alter timing*
5. Create your AI assistant 
6. Open the GUI 

**Subsequent opens:**
If you've opened the book before, it launches instantly w/ no re-processing

### Interface Controls

**Header Buttons:**
- **Chat**: Toggle the AI chat panel
- **Notes**: Toggle your notes panel

**Resizing:**
- Drag the vertical border between book and panels to adjust width
- When both chat and notes are open, drag the horizontal divider to adjust heights

**Chat Panel:**
- **New**: Start a fresh conversation thread (old chats remain in database, working on chat history)
- **X**: Close the chat panel

**Notes Panel:**
- Type freely—auto-saves to `./notes/bookname_notes.txt`
- **X**: Close the notes panel

### Keyboard Shortcuts
- **`CMD+J`**: Toggle chat panel
- **`CMD+Shift+N`**: Toggle notes panel
- **`CMD+C`** then **`CMD+L`**: Copy text in Preview, then add to chat (PDF only)
- **`CMD+K`**: Add selected text to notes (works in TXT/EPUB viewers)
- **`CMD+S`** (in notes): Manual save
- **`Enter`** (in chat): Send message (use Shift+Enter for new line)

### PDF Reading (Preview Integration)
When you open a PDF, it automatically opens in macOS Preview for the best reading experience:

1. **Read in Preview** - Perfect native rendering and smooth text selection
2. **Copy text** - Press `CMD+C` to copy text in Preview
3. **Add to chat** - Press `CMD+L` to add copied text to your chat
4. **Ask questions** - Type your question and send to AI

**Why Preview?**  
Native macOS Preview provides superior PDF rendering and text selection compared to browser-based viewers. Margin acts as your AI companion while Preview handles the reading. This way you can still get all of the benefits of highlighting in preview too.


## Troubleshooting

### "Failed to import book: File is not defined"
- You need Node.js v20+ or the `File` polyfill (already included)
- Try updating Node.js: `brew upgrade node`

### "Error: Assistant run failed with status: failed"
- Check your OpenAI API key is valid
- Ensure the vector store has finished processing (wait 60+ seconds on first import)
- Check terminal output for detailed error message

### "Error occurred in handler for 'read-file'"
- The book file may have been moved or deleted
- Re-run with the current file path: `margin ~/new/path/to/book.pdf`
- Margin will update the stored path automatically

### Vector store taking too long
- Large books (>500 pages) can take 2-3 minutes to index
- The terminal animation shows progress
- This only happens once per book

### Notes not saving
- Check the `./notes/` directory exists
- Verify write permissions: `ls -la notes/`

---

## Contributing

This is a personal self-hosted tool, but feel free to fork and customize for your own use

---

## License

MIT n shi

