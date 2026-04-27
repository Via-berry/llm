import React, { useState, useRef, useEffect } from 'react';
import MessageList from './MessageList.jsx';
import MessageInput from './MessageInput.jsx';
import ModelConfig from './ModelConfig.jsx';
import ToolsConfig from './ToolsConfig.jsx';
import { chatApi } from '../api/index.js';
import './ChatWindow.css';

function ChatWindow({
  messages,
  currentConversation,
  config,
  models,
  tools,
  streaming,
  isLoading,
  onSendMessage,
  onConfigChange,
  onModelAdd,
  onModelEdit,
  onModelDelete,
  onToolAdd,
  onToolEdit,
  onToolDelete,
  onMobileMenuClick
}) {
  const [activeTab, setActiveTab] = useState('model');
  const [streamingContent, setStreamingContent] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [localMessages, setLocalMessages] = useState([]);
  const [toolCallName, setToolCallName] = useState(null);
  const [configPanelOpen, setConfigPanelOpen] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!isStreaming && !isLoading) {
      setStreamingContent('');
    }
  }, [isStreaming, isLoading]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent, localMessages]);

  // Sync localMessages when messages from props change (after refresh)
  useEffect(() => {
    if (!isStreaming) {
      setLocalMessages([]);
    }
  }, [messages, isStreaming]);

  const handleSend = async (message) => {
    if (!currentConversation) return;
    if (!config.modelConfigId) {
      alert('请先选择一个模型配置');
      return;
    }

    // Immediately add user message to local state
    const tempUserMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: message,
      created_at: new Date().toISOString(),
    };
    setLocalMessages(prev => [...prev, tempUserMessage]);

    setIsStreaming(true);
    setStreamingContent('');

    try {
      const response = await chatApi.stream(
        currentConversation.id,
        message,
        config.modelConfigId
      );

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('event: message')) {
            continue;
          }
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6);
            try {
              const data = JSON.parse(dataStr);
              if (data.type === 'token') {
                setStreamingContent(prev => prev + data.content);
              } else if (data.type === 'tool_call') {
                setToolCallName(data.name);
              } else if (data.type === 'tool_result') {
                setToolCallName(null);
              } else if (data.type === 'done') {
                // Clear local messages and refresh from backend
                setLocalMessages([]);
                onSendMessage();
              } else if (data.type === 'error') {
                console.error('Chat error:', data.message);
                alert('发生错误: ' + data.message);
                // Remove the temp message on error
                setLocalMessages(prev => prev.filter(m => m.id !== tempUserMessage.id));
              }
            } catch (e) {
              // Ignore parse errors for partial data
            }
          }
        }
      }
    } catch (error) {
      console.error('Chat error:', error);
      alert('发送消息失败: ' + error.message);
      // Remove the temp message on error
      setLocalMessages(prev => prev.filter(m => m.id !== tempUserMessage.id));
    } finally {
      setIsStreaming(false);
    }
  };

  // Combine backend messages with locally pending messages
  const allMessages = [...messages, ...localMessages];

  return (
    <div className="chat-window">
      {/* Mobile config overlay */}
      <div
        className={`mobile-config-overlay ${configPanelOpen ? 'visible' : ''}`}
        onClick={() => setConfigPanelOpen(false)}
      />

      {/* Config panel - slides up as bottom sheet on mobile */}
      <div className={`config-panel ${configPanelOpen ? 'mobile-open' : ''}`}>
        <div className="config-panel-handle" onClick={() => setConfigPanelOpen(false)} />
        <div className="tabs">
          <button
            className={`tab ${activeTab === 'model' ? 'active' : ''}`}
            onClick={() => setActiveTab('model')}
          >
            大模型
          </button>
          <button
            className={`tab ${activeTab === 'tools' ? 'active' : ''}`}
            onClick={() => setActiveTab('tools')}
          >
            工具
          </button>
        </div>

        <div className="tab-content">
          {activeTab === 'model' ? (
            <ModelConfig
              config={config}
              models={models}
              onChange={onConfigChange}
              onModelAdd={onModelAdd}
              onModelEdit={onModelEdit}
              onModelDelete={onModelDelete}
            />
          ) : (
            <ToolsConfig
              tools={tools || []}
              onAdd={onToolAdd}
              onEdit={onToolEdit}
              onDelete={onToolDelete}
            />
          )}
        </div>
      </div>

      <div className="chat-area">
        {currentConversation ? (
          <>
            <div className="chat-header">
              <button className="mobile-menu-btn" onClick={onMobileMenuClick}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="3" y1="12" x2="21" y2="12"></line>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <line x1="3" y1="18" x2="21" y2="18"></line>
                </svg>
              </button>
              <h3>{currentConversation.title}</h3>
              <button className="mobile-config-btn" onClick={() => setConfigPanelOpen(true)}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="3"></circle>
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                </svg>
              </button>
            </div>
            <MessageList
              messages={allMessages}
              streamingContent={streamingContent}
              isStreaming={isStreaming}
              toolCallName={toolCallName}
            />
            {toolCallName && (
              <div className="streaming-indicator tool-call-indicator">
                <span className="loading-spinner"></span>
                正在调用工具: {toolCallName}
              </div>
            )}
            {streamingContent && (
              <div className="streaming-indicator">
                <span className="dot"></span>
                AI 正在输入...
              </div>
            )}
            <MessageInput
              onSend={handleSend}
              disabled={isStreaming}
            />
          </>
        ) : (
          <div className="no-conversation">
            <div className="no-conversation-header">
              <button className="mobile-menu-btn" onClick={onMobileMenuClick}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="3" y1="12" x2="21" y2="12"></line>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <line x1="3" y1="18" x2="21" y2="18"></line>
                </svg>
              </button>
            </div>
            <div className="no-conversation-icon">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
            </div>
            <h3>开始新对话</h3>
            <p>点击左上角菜单新建对话</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default ChatWindow;
