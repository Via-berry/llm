import React, { useState, useEffect } from 'react';
import './ModelConfig.css';

function ModelConfig({ config, onChange, models, onModelAdd, onModelEdit, onModelDelete }) {
  const [showForm, setShowForm] = useState(false);
  const [editingModel, setEditingModel] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    model_id: 'Pro',
    base_url: 'https://api.siliconflow.cn/v1',
    api_key: '',
    temperature: 0.7,
    is_default: false,
  });
  const [errors, setErrors] = useState({});

  const handleChange = (field, value) => {
    onChange({ ...config, [field]: value });
  };

  const handleSelectModel = (modelId) => {
    handleChange('modelConfigId', modelId);
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = '请输入配置名称';
    if (!formData.model_id.trim()) newErrors.model_id = '请输入模型标识';
    if (!formData.base_url.trim()) newErrors.base_url = '请输入 API 地址';
    if (!formData.api_key.trim()) newErrors.api_key = '请输入 API Key';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const modelData = {
      name: formData.name.trim(),
      model_id: formData.model_id.trim(),
      base_url: formData.base_url.trim(),
      api_key: formData.api_key.trim(),
      temperature: formData.temperature,
      is_default: formData.is_default,
    };

    if (editingModel) {
      onModelEdit(editingModel.id, modelData);
    } else {
      onModelAdd(modelData);
    }

    handleCancel();
  };

  const handleEdit = (model) => {
    setEditingModel(model);
    setFormData({
      name: model.name,
      model_id: model.model_id,
      base_url: model.base_url,
      api_key: model.api_key,
      temperature: model.temperature,
      is_default: model.is_default,
    });
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingModel(null);
    setFormData({
      name: '',
      model_id: 'Pro/MiniMaxAI/MiniMax-M2.5',
      base_url: 'https://api.siliconflow.cn/v1',
      api_key: '',
      temperature: 0.7,
      is_default: false,
    });
    setErrors({});
  };

  return (
    <div className="model-config">
      <div className="config-section">
        <div className="section-header">
          <h4>已配置的模型</h4>
          <button className="btn-add" onClick={() => setShowForm(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            添加模型
          </button>
        </div>

        {models.length === 0 && !showForm && (
          <div className="empty-state">
            <p>暂无配置的模型</p>
            <p className="hint">添加模型配置后，可以在此选择使用</p>
          </div>
        )}

        <div className="model-list">
          {models.map(model => (
            <div
              key={model.id}
              className={`model-item ${config.modelConfigId === model.id ? 'selected' : ''}`}
              onClick={() => handleSelectModel(model.id)}
            >
              <div className="model-radio">
                <div className={`radio-dot ${config.modelConfigId === model.id ? 'active' : ''}`}></div>
              </div>
              <div className="model-info">
                <div className="model-name">
                  {model.name}
                  {model.is_default && <span className="default-badge">默认</span>}
                </div>
                <div className="model-id">{model.model_id}</div>
              </div>
              <button
                className="btn-edit-model"
                onClick={(e) => {
                  e.stopPropagation();
                  handleEdit(model);
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                </svg>
              </button>
            </div>
          ))}
        </div>
      </div>

      {showForm && (
        <div className="form-overlay">
          <form className="model-form" onSubmit={handleSubmit}>
            <h4>{editingModel ? '编辑模型配置' : '添加模型配置'}</h4>

            <div className="form-group">
              <label>配置名称 *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="例如: 我的 SiliconFlow 配置"
              />
              {errors.name && <span className="error">{errors.name}</span>}
              <span className="hint">用于标识此配置，方便选择</span>
            </div>

            <div className="form-group">
              <label>模型标识 *</label>
              <input
                type="text"
                value={formData.model_id}
                onChange={(e) => setFormData({ ...formData, model_id: e.target.value })}
                placeholder="例如: Pro/MiniMaxAI/MiniMax-M2.5"
              />
              {errors.model_id && <span className="error">{errors.model_id}</span>}
              <span className="hint">模型的具体标识符，硅基流动格式如: Pro/MiniMaxAI/MiniMax-M2.5</span>
            </div>

            <div className="form-group">
              <label>API 地址 *</label>
              <input
                type="text"
                value={formData.base_url}
                onChange={(e) => setFormData({ ...formData, base_url: e.target.value })}
                placeholder="https://api.siliconflow.cn/v1"
              />
              {errors.base_url && <span className="error">{errors.base_url}</span>}
            </div>

            <div className="form-group">
              <label>API Key *</label>
              <input
                type="password"
                value={formData.api_key}
                onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
                placeholder="输入 API Key"
              />
              {errors.api_key && <span className="error">{errors.api_key}</span>}
            </div>

            <div className="form-group">
              <label>温度 (Temperature): {formData.temperature}</label>
              <div className="slider-container">
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={formData.temperature}
                  onChange={(e) => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                />
              </div>
              <span className="hint">较低的值使输出更确定，较高的值使输出更随机</span>
            </div>

            <div className="form-group checkbox-group">
              <label>
                <input
                  type="checkbox"
                  checked={formData.is_default}
                  onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                />
                设为默认模型
              </label>
            </div>

            <div className="form-actions">
              {editingModel && (
                <button
                  type="button"
                  className="btn-delete"
                  onClick={() => {
                    if (confirm('确定要删除此模型配置吗？')) {
                      onModelDelete(editingModel.id);
                      handleCancel();
                    }
                  }}
                >
                  删除
                </button>
              )}
              <button type="button" className="btn-cancel" onClick={handleCancel}>
                取消
              </button>
              <button type="submit" className="btn-submit">
                {editingModel ? '保存' : '添加'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default ModelConfig;
