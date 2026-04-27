import React, { useState } from 'react';
import Sidebar from './Sidebar.jsx';
import ChatWindow from './ChatWindow.jsx';
import './Layout.css';

function Layout({
  conversations,
  currentConversation,
  messages,
  config,
  models,
  tools,
  onNewConversation,
  onSelectConversation,
  onDeleteConversation,
  onSendMessage,
  onConfigChange,
  onModelAdd,
  onModelEdit,
  onModelDelete,
  onToolAdd,
  onToolEdit,
  onToolDelete,
  streaming,
  isLoading
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSelectConversation = (conv) => {
    onSelectConversation(conv);
    setSidebarOpen(false);
  };

  return (
    <div className="layout">
      {/* Mobile sidebar overlay */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'visible' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />
      <Sidebar
        conversations={conversations}
        currentConversation={currentConversation}
        onNewConversation={onNewConversation}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={onDeleteConversation}
        mobileOpen={sidebarOpen}
        onMobileClose={() => setSidebarOpen(false)}
      />
      <div className="main-content">
        <ChatWindow
          messages={messages}
          currentConversation={currentConversation}
          config={config}
          models={models}
          tools={tools}
          streaming={streaming}
          isLoading={isLoading}
          onSendMessage={onSendMessage}
          onConfigChange={onConfigChange}
          onModelAdd={onModelAdd}
          onModelEdit={onModelEdit}
          onModelDelete={onModelDelete}
          onToolAdd={onToolAdd}
          onToolEdit={onToolEdit}
          onToolDelete={onToolDelete}
          onMobileMenuClick={() => setSidebarOpen(true)}
        />
      </div>
    </div>
  );
}

export default Layout;
