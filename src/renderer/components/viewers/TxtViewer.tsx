import { useEffect, useState } from 'react';
import './TxtViewer.css';

interface TxtViewerProps {
  filePath: string;
  currentPage: number;
  onPageChange: (page: number) => void;
}

function TxtViewer({ filePath }: TxtViewerProps) {
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadFile();
  }, [filePath]);

  const loadFile = async () => {
    try {
      setLoading(true);
      setError(null);

      // Read file using Electron API (returns base64)
      const base64Content = await window.electronAPI.readFile(filePath);
      
      // Decode base64 to text
      const fileContent = atob(base64Content);
      
      setContent(fileContent);
      setLoading(false);
    } catch (err) {
      console.error('Error loading TXT file:', err);
      setError(err instanceof Error ? err.message : 'Failed to load file');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="txt-viewer">
        <div className="txt-loading">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="txt-viewer">
        <div className="txt-error">Error: {error}</div>
      </div>
    );
  }

  return (
    <div className="txt-viewer">
      <div className="txt-content">
        <pre className="txt-text">{content}</pre>
      </div>
    </div>
  );
}

export default TxtViewer;

