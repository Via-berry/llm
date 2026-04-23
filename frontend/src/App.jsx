import React, { useState, useEffect, useCallback } from 'react';
import Layout from './components/Layout.jsx';
import { conversationsApi, toolsApi, modelsApi } from './api/index.js';

function App() {
  const [conversations, setConversations] = useState([]);
  const [currentConversation, setCurrentConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [models, setModels] = useState([]);
  const [tools, setTools] = useState([]);
  const [config, setConfig] = useState({
    modelConfigId: null,
  });
  const [isLoading, setIsLoading] = useState(false);

  // Load conversations, models and tools on mount
  useEffect(() => {
    loadConversations();
    loadModels();
    loadTools();
  }, []);

  // Load messages when conversation changes
  useEffect(() => {
    if (currentConversation) {
      loadMessages(currentConversation.id);
    } else {
      setMessages([]);
    }
  }, [currentConversation]);

  const loadConversations = async () => {
    try {
      const data = await conversationsApi.list();
      setConversations(data);
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  };

  const loadModels = async () => {
    try {
      const data = await modelsApi.list();
      setModels(data);
      // Auto-select default model if available
      const defaultModel = data.find(m => m.is_default) || data[0];
      if (defaultModel) {
        setConfig(prev => ({ ...prev, modelConfigId: defaultModel.id }));
      }
    } catch (error) {
      console.error('Failed to load models:', error);
    }
  };

  const loadTools = async () => {
    try {
      const data = await toolsApi.list();
      setTools(data);
    } catch (error) {
      console.error('Failed to load tools:', error);
    }
  };

  const loadMessages = async (conversationId) => {
    try {
      const data = await conversationsApi.getMessages(conversationId);
      setMessages(data);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  const handleNewConversation = async () => {
    try {
      const newConv = await conversationsApi.create();
      setConversations(prev => [newConv, ...prev]);
      setCurrentConversation(newConv);
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  const handleSelectConversation = (conv) => {
    setCurrentConversation(conv);
  };

  const handleDeleteConversation = async (id) => {
    if (!confirm('确定要删除这个对话吗？')) return;

    try {
      await conversationsApi.delete(id);
      setConversations(prev => prev.filter(c => c.id !== id));
      if (currentConversation?.id === id) {
        setCurrentConversation(null);
      }
    } catch (error) {
      console.error('Failed to delete conversation:', error);
    }
  };

  const handleSendMessage = useCallback(async () => {
    if (currentConversation) {
      await loadMessages(currentConversation.id);
    }
  }, [currentConversation]);

  const handleConfigChange = (newConfig) => {
    setConfig(newConfig);
  };

  // Model handlers
  const handleModelAdd = async (modelData) => {
    try {
      const newModel = await modelsApi.create(modelData);
      setModels(prev => {
        const updated = [...prev, newModel];
        if (newModel.is_default || updated.length === 1) {
          setConfig(cfg => ({ ...cfg, modelConfigId: newModel.id }));
        }
        return updated;
      });
    } catch (error) {
      console.error('Failed to add model:', error);
      alert('添加模型失败: ' + error.message);
    }
  };

  const handleModelEdit = async (modelId, modelData) => {
    try {
      const updatedModel = await modelsApi.update(modelId, modelData);
      setModels(prev => prev.map(m => m.id === modelId ? updatedModel : m));
    } catch (error) {
      console.error('Failed to update model:', error);
      alert('更新模型失败: ' + error.message);
    }
  };

  const handleModelDelete = async (modelId) => {
    try {
      await modelsApi.delete(modelId);
      setModels(prev => {
        const updated = prev.filter(m => m.id !== modelId);
        // If deleted model was selected, select another
        if (config.modelConfigId === modelId) {
          setConfig(cfg => ({
            ...cfg,
            modelConfigId: updated.length > 0 ? updated[0].id : null,
          }));
        }
        return updated;
      });
    } catch (error) {
      console.error('Failed to delete model:', error);
      alert('删除模型失败: ' + error.message);
    }
  };

  // Tool handlers (global - no conversation check needed)
  const handleToolAdd = async (toolData) => {
    try {
      const newTool = await toolsApi.create(toolData);
      setTools(prev => [...prev, newTool]);
    } catch (error) {
      console.error('Failed to add tool:', error);
      alert('添加工具失败: ' + error.message);
    }
  };

  const handleToolEdit = async (toolId, toolData) => {
    try {
      const updatedTool = await toolsApi.update(toolId, toolData);
      setTools(prev => prev.map(t => t.id === toolId ? updatedTool : t));
    } catch (error) {
      console.error('Failed to update tool:', error);
      alert('更新工具失败: ' + error.message);
    }
  };

  const handleToolDelete = async (toolId) => {
    try {
      await toolsApi.delete(toolId);
      setTools(prev => prev.filter(t => t.id !== toolId));
    } catch (error) {
      console.error('Failed to delete tool:', error);
    }
  };

  return (
    <Layout
      conversations={conversations}
      currentConversation={currentConversation}
      messages={messages}
      config={config}
      models={models}
      tools={tools}
      streaming={false}
      isLoading={isLoading}
      onNewConversation={handleNewConversation}
      onSelectConversation={handleSelectConversation}
      onDeleteConversation={handleDeleteConversation}
      onSendMessage={handleSendMessage}
      onConfigChange={handleConfigChange}
      onModelAdd={handleModelAdd}
      onModelEdit={handleModelEdit}
      onModelDelete={handleModelDelete}
      onToolAdd={handleToolAdd}
      onToolEdit={handleToolEdit}
      onToolDelete={handleToolDelete}
    />
  );
}

export default App;
