import { useState, useEffect, useRef } from 'react';
import './NotesPanel.css';

interface NotesPanelProps {
  bookName: string;
  onClose: () => void;
  notes: string;
  setNotes: (notes: string) => void;
}

function NotesPanel({ bookName, onClose, notes, setNotes }: NotesPanelProps) {
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const notesFilePath = useRef<string>('');
  const notesFileName = useRef<string>('');
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!initialized) {
      loadNotes();
      setInitialized(true);
    }
  }, [bookName, initialized]);

  const loadNotes = async () => {
    try {
      // Create notes filename based on book name
      notesFileName.current = bookName.replace(/\.[^/.]+$/, '') + '_notes.txt';
      // For now, store in app directory - we'll need to get this from Electron
      notesFilePath.current = `notes/${notesFileName.current}`;

      // Ensure notes directory exists
      await window.electronAPI.ensureDir('notes');

      // Load existing notes if file exists
      const exists = await window.electronAPI.fileExists(notesFilePath.current);
      if (exists) {
        const base64Content = await window.electronAPI.readFile(notesFilePath.current);
        // Decode from base64 (readFile returns base64 for all files)
        const textContent = atob(base64Content);
        setNotes(textContent);
      }
    } catch (error) {
      console.error('Error loading notes:', error);
    }
  };

  useEffect(() => {
    // Auto-save notes after 3 seconds of inactivity
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveNotes();
    }, 3000);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [notes]);

  const saveNotes = async () => {
    try {
      setSaving(true);
      await window.electronAPI.writeFile(notesFilePath.current, notes);
      setLastSaved(new Date());
    } catch (error) {
      console.error('Error saving notes:', error);
      alert('Failed to save notes');
    } finally {
      setSaving(false);
    }
  };

  const handleManualSave = () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveNotes();
  };

  const formatLastSaved = () => {
    if (!lastSaved) return 'Not saved yet';
    const now = new Date();
    const diff = now.getTime() - lastSaved.getTime();
    const seconds = Math.floor(diff / 1000);
    
    if (seconds < 60) return 'Saved just now';
    if (seconds < 3600) return `Saved ${Math.floor(seconds / 60)}m ago`;
    return `Saved at ${lastSaved.toLocaleTimeString()}`;
  };

  return (
    <div className="notes-panel">
      <div className="notes-header">
        <h3>Notes</h3>
        <div className="notes-status">
          {saving ? (
            <span className="saving">Saving...</span>
          ) : (
            <span className="saved">{formatLastSaved()}</span>
          )}
        </div>
        <button className="close-btn" onClick={onClose} title="Close Notes">
          ×
        </button>
      </div>

      <div className="notes-content">
        <textarea
          className="notes-textarea"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Take notes about this book..."
          onKeyDown={(e) => {
            // CMD+S or CTRL+S to save
            if ((e.metaKey || e.ctrlKey) && e.key === 's') {
              e.preventDefault();
              handleManualSave();
            }
          }}
        />
      </div>

      <div className="notes-footer">
        <div className="notes-hint">
          CMD+K to add selected text • CMD+S to save manually
        </div>
        <div className="notes-file-path">
          {notesFileName.current}
        </div>
      </div>
    </div>
  );
}

export default NotesPanel;

