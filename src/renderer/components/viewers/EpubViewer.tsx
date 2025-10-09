import { useEffect, useState } from 'react';
import './EpubViewer.css';

interface EpubViewerProps {
  filePath: string;
  currentPage: number;
  onPageChange: (page: number) => void;
}

function EpubViewer({ filePath, currentPage, onPageChange }: EpubViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadEpub();
  }, [filePath]);

  const loadEpub = async () => {
    try {
      setLoading(true);
      setError(null);

      // TODO: Implement EPUB.js viewer
      // For now, just show a placeholder
      console.log('Loading EPUB from:', filePath);
      
      // Simulate loading
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setLoading(false);
    } catch (err) {
      console.error('Error loading EPUB:', err);
      setError(err instanceof Error ? err.message : 'Failed to load EPUB');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="epub-viewer">
        <div className="epub-loading">Loading EPUB...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="epub-viewer">
        <div className="epub-error">Error: {error}</div>
      </div>
    );
  }

  return (
    <div className="epub-viewer">
      <div className="epub-content">
        <div className="epub-placeholder">
          <p>EPUB Viewer</p>
          <p className="epub-file-info">{filePath}</p>
          <p className="epub-note">EPUB.js integration coming soon</p>
        </div>
      </div>
    </div>
  );
}

export default EpubViewer;

