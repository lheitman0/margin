import { useState, useEffect } from 'react';
import BookViewer from './components/BookViewer';
import ChatPanel from './components/ChatPanel';
import NotesPanel from './components/NotesPanel';
import Toast from './components/Toast';
import './App.css';

interface Book {
  id: string;
  file_path: string;
  file_name: string;
  file_type: 'pdf' | 'epub' | 'txt';
  title: string | null;
  author: string | null;
  current_page: number;
  assistant_id: string;
  thread_id: string;
}

function App() {
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [panelWidth, setPanelWidth] = useState(400); // Right panel width
  const [chatHeight, setChatHeight] = useState(50); // Chat height percentage when both open
  const [chatInput, setChatInput] = useState(''); // Lifted chat input state
  const [notes, setNotes] = useState(''); // Lifted notes state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false); // Help menu toggle

  useEffect(() => {
    // Load book data from Electron
    window.electronAPI.getBook().then((bookData) => {
      setBook(bookData);
      setCurrentPage(bookData.current_page);
      setLoading(false);
    });

    // Listen for CMD+L clipboard text from main process
    window.electronAPI.onAddTextToChat((text) => {
      // Format the text with page number
      const formattedText = `From pg ${currentPage}:\n"""\n${text}\n"""\n\n`;
      
      // Append to chat input
      setChatInput((prev) => prev + formattedText);
      
      // Auto-open chat panel
      if (!chatOpen) {
        setChatOpen(true);
      }
      
      // Show success toast
      setToastMessage('Added to chat');
    });

    // Listen for notifications from main process
    window.electronAPI.onShowNotification((notification) => {
      setToastMessage(notification.message);
    });
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // CMD+J: Toggle chat panel
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j' && !e.shiftKey) {
        e.preventDefault();
        setChatOpen((prev) => !prev);
        return;
      }

      // CMD+Shift+N: Toggle notes panel
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNotesOpen((prev) => !prev);
        return;
      }

      // CMD+K: Add selected text to notes
      // Note: CMD+L is now handled globally by main process for Preview integration
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.shiftKey) {
        e.preventDefault();
        handleAddToNotes();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [notes, notesOpen, chatOpen]);

  const handleAddToNotes = () => {
    const selection = window.getSelection();
    const selectedText = selection?.toString().trim();

    if (!selectedText) {
      return; // No selection, silent fail
    }

    // Format with timestamp and separator
    const timestamp = new Date().toLocaleString();
    const formattedText = `\n\n--- Added ${timestamp} ---\n${selectedText}\n`;

    // Append to notes
    setNotes((prev) => prev + formattedText);

    // Auto-open notes panel if closed
    if (!notesOpen) {
      setNotesOpen(true);
    }

    // Show toast feedback
    setToastMessage('Added to notes');

    // Clear selection
    selection?.removeAllRanges();
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    // Debounce saving to database
    setTimeout(() => {
      window.electronAPI.updateProgress(page);
    }, 1000);
  };

  const handleHorizontalResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = panelWidth;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const diff = startX - moveEvent.clientX;
      const newWidth = Math.max(300, Math.min(800, startWidth + diff));
      setPanelWidth(newWidth);
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleVerticalResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const container = (e.target as HTMLElement).parentElement;
    if (!container) return;

    const startY = e.clientY;
    const startHeight = chatHeight;
    const containerRect = container.getBoundingClientRect();

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const diff = moveEvent.clientY - startY;
      const percentDiff = (diff / containerRect.height) * 100;
      const newHeight = Math.max(20, Math.min(80, startHeight + percentDiff));
      setChatHeight(newHeight);
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Loading book...</p>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="error">
        <p>Failed to load book</p>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="app-header">
        <h1 className="book-title">{book.title || book.file_name}</h1>
        {book.author && <p className="book-author">by {book.author}</p>}
        <div className="header-controls">
          <button
            className={`panel-toggle ${chatOpen ? 'active' : ''}`}
            onClick={() => setChatOpen(!chatOpen)}
            title="Toggle Chat (CMD+J)"
          >
            Chat
          </button>
          <button
            className={`panel-toggle ${notesOpen ? 'active' : ''}`}
            onClick={() => setNotesOpen(!notesOpen)}
            title="Toggle Notes (CMD+Shift+N)"
          >
            Notes
          </button>
          <button
            className={`panel-toggle help-toggle ${helpOpen ? 'active' : ''}`}
            onClick={() => setHelpOpen(!helpOpen)}
            title="Keyboard Shortcuts"
          >
            ?
          </button>
        </div>
      </div>

      {helpOpen && (
        <div className="help-dropdown">
          <h3>Keyboard Shortcuts</h3>
          {book.file_type === 'pdf' && (
            <div className="help-section">
              <h4>PDF Mode (Preview):</h4>
              <ul>
                <li><kbd>CMD+C</kbd> Copy text in Preview</li>
                <li><kbd>CMD+L</kbd> Add copied text to chat</li>
              </ul>
            </div>
          )}
          <div className="help-section">
            <h4>Navigation:</h4>
            <ul>
              <li><kbd>CMD+J</kbd> Toggle chat panel</li>
              <li><kbd>CMD+Shift+N</kbd> Toggle notes panel</li>
            </ul>
          </div>
          <div className="help-section">
            <h4>Actions:</h4>
            <ul>
              <li><kbd>CMD+K</kbd> Add selected text to notes</li>
            </ul>
          </div>
        </div>
      )}

      <div className="app-content">
        {/* Hide book viewer for PDFs when panels are open */}
        {!(book.file_type === 'pdf' && (chatOpen || notesOpen)) && (
          <div className="book-viewer-container">
            <BookViewer
              book={book}
              currentPage={currentPage}
              onPageChange={handlePageChange}
              chatOpen={chatOpen}
              notesOpen={notesOpen}
            />
          </div>
        )}

        {(chatOpen || notesOpen) && (
          <>
            {/* Only show resize handle if book viewer is visible */}
            {!(book.file_type === 'pdf') && (
              <div className="resize-handle" onMouseDown={handleHorizontalResize} />
            )}
            <div 
              className="panels-container" 
              style={book.file_type === 'pdf' && (chatOpen || notesOpen)
                ? { flex: 1, width: 'auto' } // Full width for PDF mode
                : { width: `${panelWidth}px` } // Fixed width for other books
              }
            >
              {chatOpen && (
                <div 
                  className="panel" 
                  style={{ 
                    height: chatOpen && notesOpen ? `${chatHeight}%` : '100%' 
                  }}
                >
                  <ChatPanel
                    bookId={book.id}
                    bookTitle={book.title || book.file_name}
                    currentPage={currentPage}
                    onClose={() => setChatOpen(false)}
                    chatInput={chatInput}
                    setChatInput={setChatInput}
                  />
                </div>
              )}
              {chatOpen && notesOpen && (
                <div className="vertical-resize-handle" onMouseDown={handleVerticalResize} />
              )}
              {notesOpen && (
                <div 
                  className="panel"
                  style={{ 
                    height: chatOpen && notesOpen ? `${100 - chatHeight}%` : '100%' 
                  }}
                >
                  <NotesPanel
                    bookName={book.file_name}
                    onClose={() => setNotesOpen(false)}
                    notes={notes}
                    setNotes={setNotes}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {toastMessage && (
        <Toast
          message={toastMessage}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}

export default App;

