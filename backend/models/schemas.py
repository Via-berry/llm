from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class ConversationCreate(BaseModel):
    title: Optional[str] = "新对话"


class ConversationResponse(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class MessageCreate(BaseModel):
    role: str
    content: str
    tool_calls: Optional[list] = None


class MessageResponse(BaseModel):
    id: int
    conversation_id: int
    role: str
    content: str
    tool_calls: Optional[list] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ToolConfigCreate(BaseModel):
    name: str
    description: str
    api_url: str
    parameters: list  # [{"name": "param1", "type": "string", "description": "..."}]
    headers: Optional[dict] = None  # {"Content-Type": "application/json"}
    response_key_mapping: Optional[dict] = None  # {"code": "状态码", "data": "返回数据"}


class ToolConfigUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    api_url: Optional[str] = None
    parameters: Optional[list] = None
    headers: Optional[dict] = None
    response_key_mapping: Optional[dict] = None


class ToolConfigResponse(BaseModel):
    id: int
    name: str
    description: str
    api_url: str
    parameters: list
    headers: Optional[dict] = None
    response_key_mapping: Optional[dict] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ModelConfigCreate(BaseModel):
    name: str  # Display name
    model_id: str  # Model identifier
    base_url: str  # API endpoint
    api_key: str  # API Key
    temperature: float = 0.7
    is_default: bool = False


class ModelConfigUpdate(BaseModel):
    name: Optional[str] = None
    model_id: Optional[str] = None
    base_url: Optional[str] = None
    api_key: Optional[str] = None
    temperature: Optional[float] = None
    is_default: Optional[bool] = None


class ModelConfigResponse(BaseModel):
    id: int
    name: str
    model_id: str
    base_url: str
    api_key: str
    temperature: float
    is_default: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ChatRequest(BaseModel):
    conversation_id: int
    message: str
    model_config_id: Optional[int] = None  # Use global model config


class ChatStreamResponse(BaseModel):
    token: Optional[str] = None
    tool_call: Optional[dict] = None
    done: bool = False
    error: Optional[str] = None
