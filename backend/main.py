import json
from typing import List, AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, JSONResponse
from sse_starlette.sse import EventSourceResponse

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))

from models.database import Base
from services.conversation import db
from models.schemas import (
    ConversationCreate,
    ConversationResponse,
    MessageResponse,
    ToolConfigCreate,
    ToolConfigUpdate,
    ToolConfigResponse,
    ModelConfigCreate,
    ModelConfigUpdate,
    ModelConfigResponse,
    ChatRequest,
)
from services.conversation import (
    create_conversation,
    get_conversation,
    get_all_conversations,
    delete_conversation,
    create_message,
    get_messages,
    create_tool_config,
    get_tool_configs,
    delete_tool_config,
    update_tool_config,
    create_model_config,
    get_model_configs,
    get_model_config,
    get_default_model_config,
    update_model_config,
    delete_model_config,
)
from services.chat import ChatService, prepare_messages
from langchain_core.messages import HumanMessage, AIMessage


# Create database tables
Base.metadata.create_all(bind=db._engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print("Starting AI Chat API Server...")
    yield
    # Shutdown
    print("Shutting down AI Chat API Server...")


app = FastAPI(
    title="AI Chat API",
    description="LangChain-powered chat API with tool calling support",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*", "http://llm.215736296.xyz:61117", "https://llm.215736296.xyz:61117"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Health check
@app.get("/health")
async def health_check():
    return {"status": "healthy"}


# Conversation endpoints
@app.get("/api/conversations", response_model=List[ConversationResponse])
async def list_conversations():
    """Get all conversations."""
    conversations = get_all_conversations()
    return conversations


@app.post("/api/conversations", response_model=ConversationResponse)
async def new_conversation(data: ConversationCreate):
    """Create a new conversation."""
    conversation = create_conversation(title=data.title or "新对话")
    return conversation


@app.get("/api/conversations/{conversation_id}", response_model=List[MessageResponse])
async def get_conversation_messages(conversation_id: int):
    """Get all messages in a conversation."""
    conversation = get_conversation(conversation_id)
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    messages = get_messages(conversation_id)
    return messages


@app.delete("/api/conversations/{conversation_id}")
async def remove_conversation(conversation_id: int):
    """Delete a conversation."""
    success = delete_conversation(conversation_id)
    if not success:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"success": True}


# Tool config endpoints (global - shared across all conversations)
@app.get("/api/tools", response_model=List[ToolConfigResponse])
async def list_tools():
    """Get all global tools."""
    tools = get_tool_configs()
    return tools


@app.post("/api/tools", response_model=ToolConfigResponse)
async def add_tool(data: ToolConfigCreate):
    """Add a new global tool configuration."""
    tool = create_tool_config(
        name=data.name,
        description=data.description,
        api_url=data.api_url,
        parameters=data.parameters,
        headers=data.headers,
        response_key_mapping=data.response_key_mapping,
    )
    return tool


@app.put("/api/tools/{tool_id}", response_model=ToolConfigResponse)
async def edit_tool(tool_id: int, data: ToolConfigUpdate):
    """Update a tool configuration."""
    tool = update_tool_config(
        tool_id=tool_id,
        name=data.name,
        description=data.description,
        api_url=data.api_url,
        parameters=data.parameters,
        headers=data.headers,
        response_key_mapping=data.response_key_mapping,
    )
    if not tool:
        raise HTTPException(status_code=404, detail="Tool not found")
    return tool


@app.delete("/api/tools/{tool_id}")
async def remove_tool(tool_id: int):
    """Delete a tool configuration."""
    success = delete_tool_config(tool_id)
    if not success:
        raise HTTPException(status_code=404, detail="Tool not found")
    return {"success": True}


# Model config endpoints
@app.get("/api/models", response_model=List[ModelConfigResponse])
async def list_models():
    """Get all model configurations."""
    return get_model_configs()


@app.post("/api/models", response_model=ModelConfigResponse)
async def add_model(data: ModelConfigCreate):
    """Create a new model configuration."""
    return create_model_config(
        name=data.name,
        model_id=data.model_id,
        base_url=data.base_url,
        api_key=data.api_key,
        temperature=data.temperature,
        is_default=data.is_default,
    )


@app.get("/api/models/{model_id}", response_model=ModelConfigResponse)
async def get_model(model_id: int):
    """Get a model configuration by ID."""
    model = get_model_config(model_id)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    return model


@app.get("/api/models/default", response_model=ModelConfigResponse)
async def get_default_model():
    """Get the default model configuration."""
    model = get_default_model_config()
    if not model:
        raise HTTPException(status_code=404, detail="No default model configured")
    return model


@app.put("/api/models/{model_id}", response_model=ModelConfigResponse)
async def edit_model(model_id: int, data: ModelConfigUpdate):
    """Update a model configuration."""
    model = update_model_config(
        model_id=model_id,
        name=data.name,
        model_id_field=data.model_id,
        base_url=data.base_url,
        api_key=data.api_key,
        temperature=data.temperature,
        is_default=data.is_default,
    )
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    return model


@app.delete("/api/models/{model_id}")
async def remove_model(model_id: int):
    """Delete a model configuration."""
    success = delete_model_config(model_id)
    if not success:
        raise HTTPException(status_code=404, detail="Model not found")
    return {"success": True}


# Chat endpoint with streaming
@app.post("/api/chat/stream")
async def chat_stream(request: ChatRequest):
    """
    Stream chat response with tool calling support.

    Uses Server-Sent Events (SSE) for streaming.
    """
    # Get conversation
    conversation = get_conversation(request.conversation_id)
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    # Get model config
    model_config = None
    if request.model_config_id:
        model_config = get_model_config(request.model_config_id)
        if not model_config:
            raise HTTPException(status_code=404, detail="Model configuration not found")

    # Get existing messages
    db_messages = get_messages(request.conversation_id)
    conversation_messages = [
        {"role": msg.role, "content": msg.content}
        for msg in db_messages
    ]

    # Add user message
    conversation_messages.append({"role": "user", "content": request.message})

    # Save user message
    user_msg = create_message(
        conversation_id=request.conversation_id,
        role="user",
        content=request.message,
    )

    # Prepare LangChain messages
    lc_messages = prepare_messages(conversation_messages)

    # Get global tools
    tool_configs = get_tool_configs()
    tools = [
        {
            "name": tc.name,
            "description": tc.description,
            "api_url": tc.api_url,
            "parameters": tc.parameters,
            "headers": tc.headers,
            "response_key_mapping": tc.response_key_mapping,
        }
        for tc in tool_configs
    ]

    # Create chat service with model config
    chat_service = ChatService(model_config={
        "api_key": model_config.api_key if model_config else None,
        "base_url": model_config.base_url if model_config else None,
        "model_id": model_config.model_id if model_config else "Pro",
        "temperature": model_config.temperature if model_config else 0.7,
    } if model_config else None)

    async def generate():
        full_response = ""
        assistant_message = None

        try:
            async for event in chat_service.chat_stream(lc_messages, tools):
                event_type = event.get("type")

                if event_type == "token":
                    content = event.get("content", "")
                    full_response += content
                    yield {
                        "event": "message",
                        "data": json.dumps({"type": "token", "content": content})
                    }

                elif event_type == "tool_call":
                    yield {
                        "event": "message",
                        "data": json.dumps({
                            "type": "tool_call",
                            "name": event.get("name"),
                            "args": event.get("args"),
                            "id": event.get("id"),
                        })
                    }

                elif event_type == "tool_result":
                    yield {
                        "event": "message",
                        "data": json.dumps({
                            "type": "tool_result",
                            "tool_call_id": event.get("tool_call_id"),
                            "result": event.get("result"),
                        })
                    }

                elif event_type == "done":
                    # Save assistant message to database
                    if full_response:
                        create_message(
                            conversation_id=request.conversation_id,
                            role="assistant",
                            content=full_response,
                        )
                    yield {
                        "event": "message",
                        "data": json.dumps({"type": "done"})
                    }

                elif event_type == "error":
                    yield {
                        "event": "message",
                        "data": json.dumps({
                            "type": "error",
                            "message": event.get("message"),
                        })
                    }

        except Exception as e:
            yield {
                "event": "message",
                "data": json.dumps({
                    "type": "error",
                    "message": str(e),
                })
            }

    return EventSourceResponse(generate())


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
