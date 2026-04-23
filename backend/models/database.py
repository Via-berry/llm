from sqlalchemy import Column, Integer, String, Text, DateTime, JSON, Boolean, Float, ForeignKey
from sqlalchemy.orm import declarative_base, relationship
from datetime import datetime

Base = declarative_base()


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(String(255), default="新对话")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan")


class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id", ondelete="CASCADE"))
    role = Column(String(50))  # "user" / "assistant"
    content = Column(Text)
    tool_calls = Column(JSON, nullable=True)  # Store tool call info if any
    created_at = Column(DateTime, default=datetime.utcnow)

    conversation = relationship("Conversation", back_populates="messages")


class ToolConfig(Base):
    """Global tool configurations - shared across all conversations"""
    __tablename__ = "tool_configs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False)  # Tool identifier
    description = Column(Text, nullable=False)  # Tool description for LLM
    api_url = Column(String(500), nullable=False)  # API endpoint
    parameters = Column(JSON, nullable=False, default=list)  # Array of parameter definitions: [{"name": "param1", "type": "string", "description": "..."}]
    headers = Column(JSON, nullable=True)  # Custom headers: {"Authorization": "Bearer xxx"}
    response_key_mapping = Column(JSON, nullable=True)  # {"code": "状态码", "data": "返回数据"}
    created_at = Column(DateTime, default=datetime.utcnow)


class ModelConfig(Base):
    __tablename__ = "model_configs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False)  # Display name
    model_id = Column(String(255), nullable=False)  # Model identifier (e.g., "Pro", "gpt-4")
    base_url = Column(String(500), nullable=False)  # API endpoint
    api_key = Column(String(500), nullable=False)  # API Key
    temperature = Column(Float, default=0.7)  # Temperature parameter
    is_default = Column(Boolean, default=False)  # Default model
    created_at = Column(DateTime, default=datetime.utcnow)
