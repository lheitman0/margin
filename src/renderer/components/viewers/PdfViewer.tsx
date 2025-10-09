import './PdfViewer.css';

interface PdfViewerProps {
  filePath: string;
  currentPage: number;
  onPageChange: (page: number) => void;
}

function PdfViewer({ filePath }: PdfViewerProps) {
  // Use Chromium's built-in PDF viewer - much simpler!
  // Convert file path to file:// URL for iframe
  const pdfUrl = `file://${filePath}`;

  return (
    <div className="pdf-viewer">
      <iframe
        src={pdfUrl}
        className="pdf-iframe"
        title="PDF Viewer"
      />
    </div>
  );
}

export default PdfViewer;
