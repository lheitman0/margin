import { useState, useEffect, useRef } from 'react';
import './ChatPanel.css';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

interface ChatPanelProps {
  bookId: string;
  bookTitle: string;
  currentPage: number;
  onClose: () => void;
  chatInput: string;
  setChatInput: (input: string) => void;
}

function ChatPanel({ bookId, bookTitle, currentPage, onClose, chatInput, setChatInput }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [showNewChatConfirm, setShowNewChatConfirm] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadChatHistory();
  }, [bookId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadChatHistory = async () => {
    try {
      const history = await window.electronAPI.getChatHistory();
      setMessages(history);
      setLoadingHistory(false);
    } catch (error) {
      console.error('Error loading chat history:', error);
      setLoadingHistory(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleNewChat = () => {
    if (messages.length === 0) {
      return; // Nothing to clear
    }
    setShowNewChatConfirm(true);
  };

  const confirmNewChat = async () => {
    try {
      setShowNewChatConfirm(false);
      setLoading(true);
      
      // Create new thread on backend
      await window.electronAPI.createNewThread();
      
      // Clear messages in UI
      setMessages([]);
      
      console.log('New conversation thread created');
    } catch (error) {
      console.error('Error creating new thread:', error);
      alert('Failed to create new conversation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!chatInput.trim() || loading) return;

    const userMessage = chatInput.trim();
    setChatInput('');
    setLoading(true);

    try {
      // Add user message optimistically
      const tempUserMsg: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: userMessage,
        created_at: new Date().toISOString(),
      };
      setMessages(prev => [...prev, tempUserMsg]);

      // Get AI response
      const response = await window.electronAPI.sendMessage(userMessage, currentPage);

      // Add assistant response
      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response,
        created_at: new Date().toISOString(),
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <h3>Chat</h3>
        <button 
          className="new-chat-btn" 
          onClick={handleNewChat}
          disabled={messages.length === 0}
          title="Start New Chat"
        >
          New
        </button>
        <button className="close-btn" onClick={onClose} title="Close Chat">
          ×
        </button>
      </div>

      {showNewChatConfirm && (
        <div className="new-chat-confirm">
          <p>Start a new conversation? This will clear the current chat from view.</p>
          <div className="confirm-buttons">
            <button onClick={confirmNewChat}>Yes, Clear Chat</button>
            <button onClick={() => setShowNewChatConfirm(false)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="chat-messages">
        {loadingHistory ? (
          <div className="chat-loading">Loading chat history...</div>
        ) : messages.length === 0 ? (
          <div className="chat-empty">
            <p>No messages yet.</p>
            <p className="chat-hint">
              Ask questions about "{bookTitle}" and I'll help you understand it better!
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div key={msg.id} className={`chat-message ${msg.role}`}>
                <div className="message-role">
                  {msg.role === 'user' ? 'You' : 'Assistant'}
                </div>
                <div className="message-content">{msg.content}</div>
              </div>
            ))}
            {loading && (
              <div className="chat-message assistant">
                <div className="message-role">Assistant</div>
                <div className="message-content typing-indicator">
                  <span className="dot"></span>
                  <span className="dot"></span>
                  <span className="dot"></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <form className="chat-input-container" onSubmit={handleSubmit}>
        <textarea
          className="chat-input"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder="Ask about this book... (CMD+L to add selected text)"
          rows={3}
          disabled={loading}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
        />
        <button type="submit" className="chat-send-btn" disabled={loading || !chatInput.trim()}>
          {loading ? '...' : 'Send'}
        </button>
      </form>
    </div>
  );
}

export default ChatPanel;

