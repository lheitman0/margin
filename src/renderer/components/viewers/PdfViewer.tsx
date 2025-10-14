import { useEffect, useState, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import './PdfViewer.css';

// Note: PDF.js worker is configured globally in main.tsx

interface PdfViewerProps {
  filePath: string;
  currentPage: number;
  onPageChange: (page: number) => void;
}

function PdfViewer({ filePath, currentPage, onPageChange }: PdfViewerProps) {
  const [pdf, setPdf] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(currentPage || 1);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);

  // Load PDF document
  useEffect(() => {
    loadPdf();
  }, [filePath]);

  // Render page when page number changes
  useEffect(() => {
    if (pdf) {
      renderPage(pageNum);
    }
  }, [pdf, pageNum]);

  const loadPdf = async () => {
    try {
      setLoading(true);
      setError(null);

      // Read file as base64
      const base64 = await window.electronAPI.readFile(filePath);
      
      // Convert base64 to Uint8Array
      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Load PDF
      const loadingTask = pdfjsLib.getDocument({ data: bytes });
      const pdfDoc = await loadingTask.promise;
      
      setPdf(pdfDoc);
      setNumPages(pdfDoc.numPages);
      setPageNum(currentPage || 1);
      setLoading(false);
    } catch (err) {
      console.error('Error loading PDF:', err);
      setError(err instanceof Error ? err.message : 'Failed to load PDF');
      setLoading(false);
    }
  };

  const renderPage = async (pageNumber: number) => {
    if (!pdf || !canvasRef.current || !textLayerRef.current) return;

    try {
      const page = await pdf.getPage(pageNumber);
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      // Set up viewport
      const viewport = page.getViewport({ scale: 1.5 });
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      // Render PDF page to canvas
      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      };
      await page.render(renderContext).promise;

      // Render text layer for selection
      const textLayer = textLayerRef.current;
      textLayer.innerHTML = ''; // Clear previous text layer
      
      const textContent = await page.getTextContent();
      
      // Set text layer dimensions to match canvas
      textLayer.style.width = `${viewport.width}px`;
      textLayer.style.height = `${viewport.height}px`;

      // Render each text item with proper positioning
      textContent.items.forEach((item: any) => {
        if (item.str && item.str.trim()) {
          const textDiv = document.createElement('span');
          textDiv.textContent = item.str;
          textDiv.className = 'pdf-text-item';
          
          // Calculate position using viewport transform
          const tx = pdfjsLib.Util.transform(
            viewport.transform,
            item.transform
          );
          
          // Calculate font size
          const fontSize = Math.sqrt((tx[2] * tx[2]) + (tx[3] * tx[3]));
          const fontHeight = fontSize;
          
          // Apply positioning and styling
          textDiv.style.position = 'absolute';
          textDiv.style.left = `${tx[4]}px`;
          textDiv.style.top = `${tx[5] - fontHeight}px`; // Adjust for baseline
          textDiv.style.fontSize = `${fontHeight}px`;
          textDiv.style.fontFamily = 'sans-serif';
          
          // Calculate width scaling
          const fontWidth = item.width;
          const textWidth = item.str.length * fontSize * 0.5;
          if (textWidth > 0) {
            const scaleX = fontWidth / textWidth;
            textDiv.style.transform = `scaleX(${scaleX})`;
          }
          textDiv.style.transformOrigin = 'left bottom';
          
          textLayer.appendChild(textDiv);
        }
      });

      onPageChange(pageNumber);
    } catch (err) {
      console.error('Error rendering page:', err);
    }
  };

  const goToNextPage = () => {
    if (pageNum < numPages) {
      setPageNum(pageNum + 1);
    }
  };

  const goToPrevPage = () => {
    if (pageNum > 1) {
      setPageNum(pageNum - 1);
    }
  };

  if (loading) {
    return (
      <div className="pdf-viewer">
        <div className="pdf-loading">Loading PDF...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pdf-viewer">
        <div className="pdf-error">Error: {error}</div>
      </div>
    );
  }

  return (
    <div className="pdf-viewer">
      <div className="pdf-controls">
        <button onClick={goToPrevPage} disabled={pageNum <= 1}>
          ← Previous
        </button>
        <span className="pdf-page-info">
          Page {pageNum} of {numPages}
        </span>
        <button onClick={goToNextPage} disabled={pageNum >= numPages}>
          Next →
        </button>
      </div>
      <div className="pdf-container">
        <div className="pdf-page">
          <canvas ref={canvasRef} />
          <div ref={textLayerRef} className="pdf-text-layer" />
        </div>
      </div>
    </div>
  );
}

export default PdfViewer;
