import React, { useState } from 'react';
import './ToolsConfig.css';

function ToolsConfig({ tools, onAdd, onEdit, onDelete, disabled }) {
  const [showForm, setShowForm] = useState(false);
  const [editingToolId, setEditingToolId] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    api_url: '',
    parameters: [{ name: '', type: 'string', description: '', required: true }],
    headers: '{}',
    response_key_mapping: '{}',
  });
  const [errors, setErrors] = useState({});

  const handleAddParam = () => {
    setFormData({
      ...formData,
      parameters: [
        ...formData.parameters,
        { name: '', type: 'string', description: '', required: true },
      ],
    });
  };

  const handleRemoveParam = (index) => {
    setFormData({
      ...formData,
      parameters: formData.parameters.filter((_, i) => i !== index),
    });
  };

  const handleParamChange = (index, field, value) => {
    const newParams = [...formData.parameters];
    newParams[index] = { ...newParams[index], [field]: value };
    setFormData({ ...formData, parameters: newParams });
  };

  const parseJsonField = (value, fieldName) => {
    if (!value || value.trim() === '') return null;
    try {
      return JSON.parse(value);
    } catch (e) {
      setErrors({ ...errors, [fieldName]: `JSON 格式错误: ${e.message}` });
      return undefined;
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = '请输入工具名称';
    if (!formData.description.trim()) newErrors.description = '请输入工具描述';
    if (!formData.api_url.trim()) newErrors.api_url = '请输入 API 地址';

    // Parameters are optional - allow empty parameters for tools that don't need any
    const validParams = formData.parameters.filter(p => p.name.trim());

    // Validate JSON fields
    if (formData.headers && formData.headers.trim()) {
      try {
        JSON.parse(formData.headers);
      } catch (e) {
        newErrors.headers = `Headers JSON 格式错误: ${e.message}`;
      }
    }
    if (formData.response_key_mapping && formData.response_key_mapping.trim()) {
      try {
        JSON.parse(formData.response_key_mapping);
      } catch (e) {
        newErrors.response_key_mapping = `响应映射 JSON 格式错误: ${e.message}`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    // Only include parameters that have a name
    const cleanParams = formData.parameters
      .filter(p => p.name.trim())
      .map(p => ({
        name: p.name.trim(),
        type: p.type,
        description: p.description.trim(),
        required: p.required,
      }));

    const headers = parseJsonField(formData.headers, 'headers');
    const responseKeyMapping = parseJsonField(formData.response_key_mapping, 'response_key_mapping');

    const toolData = {
      name: formData.name.trim(),
      description: formData.description.trim(),
      api_url: formData.api_url.trim(),
      parameters: cleanParams, // Can be empty array for tools without parameters
      headers,
      response_key_mapping: responseKeyMapping,
    };

    if (editingToolId !== null) {
      onEdit(editingToolId, toolData);
    } else {
      onAdd(toolData);
    }

    handleCancel();
  };

  const handleEdit = (toolId) => {
    const tool = tools.find(t => t.id === toolId);
    setEditingToolId(toolId);
    setFormData({
      name: tool.name || '',
      description: tool.description || '',
      api_url: tool.api_url || '',
      parameters: tool.parameters?.length > 0 ? tool.parameters : [{ name: '', type: 'string', description: '', required: true }],
      headers: tool.headers ? JSON.stringify(tool.headers, null, 2) : '{}',
      response_key_mapping: tool.response_key_mapping ? JSON.stringify(tool.response_key_mapping, null, 2) : '{}',
    });
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingToolId(null);
    setFormData({
      name: '',
      description: '',
      api_url: '',
      parameters: [{ name: '', type: 'string', description: '', required: true }],
      headers: '{}',
      response_key_mapping: '{}',
    });
    setErrors({});
  };

  return (
    <div className="tools-config">
      <div className="tools-header">
        <h4>已配置的工具</h4>
        {!disabled && (
          <button className="btn-add-tool" onClick={() => setShowForm(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            添加工具
          </button>
        )}
      </div>

      {disabled && (
        <div className="tools-warning">
          请先选择一个对话或创建新对话
        </div>
      )}

      {tools.length === 0 && !showForm && (
        <div className="tools-empty">
          <p>暂无配置的工具</p>
          <p className="tools-empty-hint">
            工具允许大模型在对话中调用外部 API 来完成任务
          </p>
        </div>
      )}

      <div className="tools-list">
        {tools.map((tool, index) => (
          <div key={tool.id || index} className="tool-item">
            <div className="tool-info" onClick={() => !disabled && handleEdit(tool.id)}>
              <div className="tool-name">
                {tool.name}
                {tool.headers && <span className="tool-badge">Headers</span>}
                {tool.response_key_mapping && <span className="tool-badge">映射</span>}
              </div>
              <div className="tool-desc">{tool.description}</div>
              <div className="tool-params">
                参数: {tool.parameters?.map(p => p.name).join(', ') || '无'}
              </div>
            </div>
            <button
              className="btn-delete-tool"
              onClick={() => {
                if (confirm('确定要删除这个工具吗？')) {
                  onDelete(tool.id);
                }
              }}
              disabled={disabled}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 6h18"></path>
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="tool-form-overlay">
          <form className="tool-form" onSubmit={handleSubmit}>
            <h4>{editingToolId !== null ? '编辑工具' : '添加工具'}</h4>

            <div className="form-group">
              <label>工具名称 *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="例如: get_weather"
              />
              {errors.name && <span className="error">{errors.name}</span>}
              <span className="hint">工具的唯一标识符，用于大模型识别调用</span>
            </div>

            <div className="form-group">
              <label>工具描述 *</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="例如: 获取指定城市的当前天气信息"
                rows={3}
              />
              {errors.description && <span className="error">{errors.description}</span>}
              <span className="hint">详细描述工具的功能，大模型会根据此描述决定是否调用</span>
            </div>

            <div className="form-group">
              <label>API 地址 *</label>
              <input
                type="text"
                value={formData.api_url}
                onChange={(e) => setFormData({ ...formData, api_url: e.target.value })}
                placeholder="https://api.example.com/tool"
              />
              {errors.api_url && <span className="error">{errors.api_url}</span>}
              <span className="hint">工具 API 的完整 URL 地址，请求方法为 POST，参数以 JSON 格式发送</span>
            </div>

            <div className="form-group">
              <label>请求 Headers (JSON)</label>
              <textarea
                value={formData.headers}
                onChange={(e) => {
                  setFormData({ ...formData, headers: e.target.value });
                  if (errors.headers) {
                    const newErrors = { ...errors };
                    delete newErrors.headers;
                    setErrors(newErrors);
                  }
                }}
                placeholder='{"Content-Type": "application/json", "Authorization": "Bearer xxx"}'
                rows={3}
              />
              {errors.headers && <span className="error">{errors.headers}</span>}
              <span className="hint">自定义请求头，JSON 格式</span>
            </div>

            <div className="form-group">
              <label>响应 Key 映射 (JSON)</label>
              <textarea
                value={formData.response_key_mapping}
                onChange={(e) => {
                  setFormData({ ...formData, response_key_mapping: e.target.value });
                  if (errors.response_key_mapping) {
                    const newErrors = { ...errors };
                    delete newErrors.response_key_mapping;
                    setErrors(newErrors);
                  }
                }}
                placeholder='{"code": "状态码", "data": "返回数据", "message": "消息"}'
                rows={3}
              />
              {errors.response_key_mapping && <span className="error">{errors.response_key_mapping}</span>}
              <span className="hint">定义返回值中每个 key 的语义，例如 &#123;"code": "状态码"&#125; 会将返回的 code 字段重命名为"状态码"</span>
            </div>

            <div className="form-group">
              <div className="params-header">
                <label>参数定义</label>
                <button type="button" className="btn-add-param" onClick={handleAddParam}>
                  + 添加参数
                </button>
              </div>
              {errors.parameters && <span className="error">{errors.parameters}</span>}

              <div className="params-list">
                {formData.parameters.map((param, index) => (
                  <div key={index} className="param-item">
                    <input
                      type="text"
                      value={param.name}
                      onChange={(e) => handleParamChange(index, 'name', e.target.value)}
                      placeholder="参数名"
                      className="param-name"
                    />
                    <select
                      value={param.type}
                      onChange={(e) => handleParamChange(index, 'type', e.target.value)}
                      className="param-type"
                    >
                      <option value="string">字符串</option>
                      <option value="number">数字</option>
                      <option value="boolean">布尔值</option>
                      <option value="object">对象</option>
                      <option value="array">数组</option>
                    </select>
                    <input
                      type="text"
                      value={param.description}
                      onChange={(e) => handleParamChange(index, 'description', e.target.value)}
                      placeholder="参数描述"
                      className="param-desc"
                    />
                    <button
                      type="button"
                      className="btn-remove-param"
                      onClick={() => handleRemoveParam(index)}
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
              <span className="hint">定义工具 API 所需的参数，大模型会根据用户输入自动填充</span>
            </div>

            <div className="form-actions">
              <button type="button" className="btn-cancel" onClick={handleCancel}>
                取消
              </button>
              <button type="submit" className="btn-submit">
                {editingToolId !== null ? '保存' : '添加'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default ToolsConfig;
