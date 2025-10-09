import { useEffect, useState } from 'react';
import TxtViewer from './viewers/TxtViewer';
import PdfViewer from './viewers/PdfViewer';
import EpubViewer from './viewers/EpubViewer';
import './BookViewer.css';

interface Book {
  id: string;
  file_path: string;
  file_type: 'pdf' | 'epub' | 'txt';
  title: string | null;
}

interface BookViewerProps {
  book: Book;
  currentPage: number;
  onPageChange: (page: number) => void;
}

function BookViewer({ book, currentPage, onPageChange }: BookViewerProps) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Reset error when book changes
    setError(null);
  }, [book.id]);

  const renderViewer = () => {
    try {
      switch (book.file_type) {
        case 'txt':
          return (
            <TxtViewer
              filePath={book.file_path}
              currentPage={currentPage}
              onPageChange={onPageChange}
            />
          );
        case 'pdf':
          return (
            <PdfViewer
              filePath={book.file_path}
              currentPage={currentPage}
              onPageChange={onPageChange}
            />
          );
        case 'epub':
          return (
            <EpubViewer
              filePath={book.file_path}
              currentPage={currentPage}
              onPageChange={onPageChange}
            />
          );
        default:
          return (
            <div className="viewer-error">
              <p>Unsupported file type: {book.file_type}</p>
            </div>
          );
      }
    } catch (err) {
      console.error('Error rendering book:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      return null;
    }
  };

  if (error) {
    return (
      <div className="book-viewer">
        <div className="viewer-error">
          <h3>Error loading book</h3>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return <div className="book-viewer">{renderViewer()}</div>;
}

export default BookViewer;

