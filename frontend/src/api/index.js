const API_BASE = '/api';

// Conversations API
export const conversationsApi = {
  list: async () => {
    const res = await fetch(`${API_BASE}/conversations`);
    if (!res.ok) throw new Error('Failed to fetch conversations');
    return res.json();
  },

  create: async (title = '新对话') => {
    const res = await fetch(`${API_BASE}/conversations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error('Failed to create conversation');
    return res.json();
  },

  getMessages: async (conversationId) => {
    const res = await fetch(`${API_BASE}/conversations/${conversationId}`);
    if (!res.ok) throw new Error('Failed to fetch messages');
    return res.json();
  },

  delete: async (conversationId) => {
    const res = await fetch(`${API_BASE}/conversations/${conversationId}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete conversation');
    return res.json();
  },
};

// Tools API (global - shared across all conversations)
export const toolsApi = {
  list: async () => {
    const res = await fetch(`${API_BASE}/tools`);
    if (!res.ok) throw new Error('Failed to fetch tools');
    return res.json();
  },

  create: async (toolData) => {
    const res = await fetch(`${API_BASE}/tools`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toolData),
    });
    if (!res.ok) throw new Error('Failed to create tool');
    return res.json();
  },

  update: async (toolId, toolData) => {
    const res = await fetch(`${API_BASE}/tools/${toolId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toolData),
    });
    if (!res.ok) throw new Error('Failed to update tool');
    return res.json();
  },

  delete: async (toolId) => {
    const res = await fetch(`${API_BASE}/tools/${toolId}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete tool');
    return res.json();
  },
};

// Models API
export const modelsApi = {
  list: async () => {
    const res = await fetch(`${API_BASE}/models`);
    if (!res.ok) throw new Error('Failed to fetch models');
    return res.json();
  },

  get: async (modelId) => {
    const res = await fetch(`${API_BASE}/models/${modelId}`);
    if (!res.ok) throw new Error('Failed to fetch model');
    return res.json();
  },

  getDefault: async () => {
    const res = await fetch(`${API_BASE}/models/default`);
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error('Failed to fetch default model');
    }
    return res.json();
  },

  create: async (modelData) => {
    const res = await fetch(`${API_BASE}/models`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(modelData),
    });
    if (!res.ok) throw new Error('Failed to create model');
    return res.json();
  },

  update: async (modelId, modelData) => {
    const res = await fetch(`${API_BASE}/models/${modelId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(modelData),
    });
    if (!res.ok) throw new Error('Failed to update model');
    return res.json();
  },

  delete: async (modelId) => {
    const res = await fetch(`${API_BASE}/models/${modelId}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete model');
    return res.json();
  },
};

// Chat API (Streaming)
export const chatApi = {
  stream: async (conversationId, message, modelConfigId) => {
    const response = await fetch(`${API_BASE}/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        conversation_id: conversationId,
        message,
        model_config_id: modelConfigId,
      }),
    });

    if (!response.ok) {
      throw new Error('Chat request failed');
    }

    return response;
  },
};
