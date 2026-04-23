from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from typing import List, Optional
from datetime import datetime

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

from models.database import Base, Conversation, Message, ToolConfig, ModelConfig


class Database:
    """Database singleton manager."""

    _instance = None
    _engine = None
    _session_factory = None

    @classmethod
    def get_instance(cls):
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def __init__(self):
        if Database._engine is None:
            Database._engine = create_engine(
                "sqlite:///./ai_chat.db",
                connect_args={"check_same_thread": False}
            )
            Database._session_factory = sessionmaker(bind=Database._engine)
            Base.metadata.create_all(Database._engine)

    def get_session(self) -> Session:
        return Database._session_factory()


db = Database.get_instance()


def get_session() -> Session:
    return db.get_session()


# Conversation operations
def create_conversation(title: str = "新对话") -> Conversation:
    session = get_session()
    try:
        conv = Conversation(title=title)
        session.add(conv)
        session.commit()
        session.refresh(conv)
        return conv
    finally:
        session.close()


def get_conversation(conversation_id: int) -> Optional[Conversation]:
    session = get_session()
    try:
        return session.query(Conversation).filter(Conversation.id == conversation_id).first()
    finally:
        session.close()


def get_all_conversations() -> List[Conversation]:
    session = get_session()
    try:
        return session.query(Conversation).order_by(Conversation.updated_at.desc()).all()
    finally:
        session.close()


def update_conversation_timestamp(conversation_id: int):
    session = get_session()
    try:
        conv = session.query(Conversation).filter(Conversation.id == conversation_id).first()
        if conv:
            conv.updated_at = datetime.utcnow()
            session.commit()
    finally:
        session.close()


def delete_conversation(conversation_id: int) -> bool:
    session = get_session()
    try:
        conv = session.query(Conversation).filter(Conversation.id == conversation_id).first()
        if conv:
            session.delete(conv)
            session.commit()
            return True
        return False
    finally:
        session.close()


# Message operations
def create_message(conversation_id: int, role: str, content: str, tool_calls=None) -> Message:
    session = get_session()
    try:
        msg = Message(
            conversation_id=conversation_id,
            role=role,
            content=content,
            tool_calls=tool_calls
        )
        session.add(msg)
        session.commit()
        session.refresh(msg)
        update_conversation_timestamp(conversation_id)
        return msg
    finally:
        session.close()


def get_messages(conversation_id: int) -> List[Message]:
    session = get_session()
    try:
        return session.query(Message).filter(
            Message.conversation_id == conversation_id
        ).order_by(Message.created_at.asc()).all()
    finally:
        session.close()


# Tool config operations (global - shared across all conversations)
def create_tool_config(name: str, description: str, api_url: str, parameters: list,
                       headers=None, response_key_mapping=None) -> ToolConfig:
    session = get_session()
    try:
        tool = ToolConfig(
            name=name,
            description=description,
            api_url=api_url,
            parameters=parameters,
            headers=headers,
            response_key_mapping=response_key_mapping
        )
        session.add(tool)
        session.commit()
        session.refresh(tool)
        return tool
    finally:
        session.close()


def get_tool_configs() -> List[ToolConfig]:
    """Get all global tool configurations"""
    session = get_session()
    try:
        return session.query(ToolConfig).order_by(ToolConfig.created_at.desc()).all()
    finally:
        session.close()


def get_tool_config(tool_id: int) -> Optional[ToolConfig]:
    session = get_session()
    try:
        return session.query(ToolConfig).filter(ToolConfig.id == tool_id).first()
    finally:
        session.close()


def delete_tool_config(tool_id: int) -> bool:
    session = get_session()
    try:
        tool = session.query(ToolConfig).filter(ToolConfig.id == tool_id).first()
        if tool:
            session.delete(tool)
            session.commit()
            return True
        return False
    finally:
        session.close()


def update_tool_config(tool_id: int, name=None, description=None, api_url=None,
                       parameters=None, headers=None, response_key_mapping=None) -> Optional[ToolConfig]:
    session = get_session()
    try:
        tool = session.query(ToolConfig).filter(ToolConfig.id == tool_id).first()
        if not tool:
            return None
        if name is not None:
            tool.name = name
        if description is not None:
            tool.description = description
        if api_url is not None:
            tool.api_url = api_url
        if parameters is not None:
            tool.parameters = parameters
        if headers is not None:
            tool.headers = headers
        if response_key_mapping is not None:
            tool.response_key_mapping = response_key_mapping
        session.commit()
        session.refresh(tool)
        return tool
    finally:
        session.close()


# Model config operations
def create_model_config(name: str, model_id: str, base_url: str, api_key: str,
                        temperature: float = 0.7, is_default: bool = False) -> ModelConfig:
    session = get_session()
    try:
        # If setting as default, unset other defaults first
        if is_default:
            session.query(ModelConfig).update({ModelConfig.is_default: False})
        model = ModelConfig(
            name=name,
            model_id=model_id,
            base_url=base_url,
            api_key=api_key,
            temperature=temperature,
            is_default=is_default
        )
        session.add(model)
        session.commit()
        session.refresh(model)
        return model
    finally:
        session.close()


def get_model_configs() -> List[ModelConfig]:
    session = get_session()
    try:
        return session.query(ModelConfig).order_by(ModelConfig.created_at.desc()).all()
    finally:
        session.close()


def get_model_config(model_id: int) -> Optional[ModelConfig]:
    session = get_session()
    try:
        return session.query(ModelConfig).filter(ModelConfig.id == model_id).first()
    finally:
        session.close()


def get_default_model_config() -> Optional[ModelConfig]:
    session = get_session()
    try:
        return session.query(ModelConfig).filter(ModelConfig.is_default == True).first()
    finally:
        session.close()


def update_model_config(model_id: int, name=None, model_id_field=None, base_url=None,
                        api_key=None, temperature=None, is_default=None) -> Optional[ModelConfig]:
    session = get_session()
    try:
        model = session.query(ModelConfig).filter(ModelConfig.id == model_id).first()
        if not model:
            return None
        if is_default and not model.is_default:
            session.query(ModelConfig).update({ModelConfig.is_default: False})
        if name is not None:
            model.name = name
        if model_id_field is not None:
            model.model_id = model_id_field
        if base_url is not None:
            model.base_url = base_url
        if api_key is not None:
            model.api_key = api_key
        if temperature is not None:
            model.temperature = temperature
        if is_default is not None:
            model.is_default = is_default
        session.commit()
        session.refresh(model)
        return model
    finally:
        session.close()


def delete_model_config(model_id: int) -> bool:
    session = get_session()
    try:
        model = session.query(ModelConfig).filter(ModelConfig.id == model_id).first()
        if model:
            session.delete(model)
            session.commit()
            return True
        return False
    finally:
        session.close()
