import './PreviewInfo.css';

interface PreviewInfoProps {
  bookTitle: string;
}

function PreviewInfo({ bookTitle }: PreviewInfoProps) {
  return (
    <div className="preview-status">
      <div className="preview-icon">📄</div>
      <div className="preview-text">
        <h3>Reading in Preview</h3>
        <p>{bookTitle}</p>
        <p className="preview-hint">Click <strong>?</strong> in the header for keyboard shortcuts</p>
      </div>
    </div>
  );
}

export default PreviewInfo;

