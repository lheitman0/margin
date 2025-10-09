import { useState, useEffect } from 'react';
import BookViewer from './components/BookViewer';
import ChatPanel from './components/ChatPanel';
import NotesPanel from './components/NotesPanel';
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

  useEffect(() => {
    // Load book data from Electron
    window.electronAPI.getBook().then((bookData) => {
      setBook(bookData);
      setCurrentPage(bookData.current_page);
      setLoading(false);
    });
  }, []);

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
        </div>
      </div>

      <div className="app-content">
        <div className="book-viewer-container">
          <BookViewer
            book={book}
            currentPage={currentPage}
            onPageChange={handlePageChange}
          />
        </div>

        {(chatOpen || notesOpen) && (
          <>
            <div className="resize-handle" onMouseDown={handleHorizontalResize} />
            <div className="panels-container" style={{ width: `${panelWidth}px` }}>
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
                  />
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;

