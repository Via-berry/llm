import React from 'react';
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
  return (
    <div className="layout">
      <Sidebar
        conversations={conversations}
        currentConversation={currentConversation}
        onNewConversation={onNewConversation}
        onSelectConversation={onSelectConversation}
        onDeleteConversation={onDeleteConversation}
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
        />
      </div>
    </div>
  );
}

export default Layout;
