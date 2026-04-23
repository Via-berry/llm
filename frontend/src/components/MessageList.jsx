import React, { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './MessageList.css';

function MessageList({ messages, streamingContent, isStreaming }) {
  const messagesEndRef = useRef(null);

  // Auto-scroll to bottom when new messages or streaming content changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent, isStreaming]);

  return (
    <div className="message-list">
      {messages.length === 0 && !streamingContent && (
        <div className="message-empty">
          <p>开始对话吧！</p>
        </div>
      )}

      {messages.map((msg, index) => (
        <div key={msg.id || index} className={`message message-${msg.role}`}>
          <div className="message-avatar">
            {msg.role === 'user' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
              </svg>
            )}
          </div>
          <div className="message-content">
            <div className="message-text">
              {msg.role === 'assistant' ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              ) : (
                msg.content
              )}
            </div>
            {msg.tool_calls && msg.tool_calls.length > 0 && (
              <div className="message-tool-info">
                工具调用: {msg.tool_calls.map(tc => tc.name || tc.function?.name).join(', ')}
              </div>
            )}
          </div>
        </div>
      ))}

      {isStreaming && !streamingContent && (
        <div className="message message-assistant">
          <div className="message-avatar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
            </svg>
          </div>
          <div className="message-content">
            <div className="loading-indicator">
              <span className="loading-spinner"></span>
              AI 正在思考...
            </div>
          </div>
        </div>
      )}

      {streamingContent && (
        <div className="message message-assistant">
          <div className="message-avatar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
            </svg>
          </div>
          <div className="message-content">
            <div className="message-text">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingContent}</ReactMarkdown>
            </div>
            <span className="typing-cursor">|</span>
          </div>
        </div>
      )}
      <div ref={messagesEndRef} />
    </div>
  );
}

export default MessageList;
