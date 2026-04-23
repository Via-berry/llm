import json
from typing import List, AsyncIterator
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage, BaseMessage
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))

from chain import ChatChain, create_chat_chain
from tools.registry import create_tool_from_config


class ChatService:
    """Service for handling chat operations."""

    def __init__(self, model_config: dict = None, api_key: str = None, model: str = "Pro",
                 base_url: str = None, temperature: float = 0.7):
        if model_config:
            self.chain = ChatChain.from_model_config(model_config)
        else:
            self.chain = create_chat_chain(
                api_key=api_key,
                base_url=base_url,
                model_id=model,
                temperature=temperature
            )

    async def chat_stream(
        self,
        messages: List[BaseMessage],
        tools: List[dict],
    ) -> AsyncIterator[dict]:
        """
        Process a chat message with tools and yield streaming responses.

        Args:
            messages: List of conversation messages
            tools: List of tool configurations
        """
        # Convert tool configs to DynamicTool objects
        dynamic_tools = []
        for tool_config in tools:
            dt = create_tool_from_config(
                name=tool_config.get("name"),
                description=tool_config.get("description"),
                api_url=tool_config.get("api_url"),
                parameters=tool_config.get("parameters", []),
                headers=tool_config.get("headers"),
                response_key_mapping=tool_config.get("response_key_mapping")
            )
            dynamic_tools.append(dt)

        async for event in self.chain.chat_stream(
            messages=messages,
            tools=dynamic_tools,
        ):
            yield event

    async def chat(self, messages: List[BaseMessage], tools: List[dict]) -> str:
        """Non-streaming chat - returns full response."""
        full_response = ""
        async for event in self.chat_stream(messages, tools):
            if event["type"] == "token":
                full_response += event["content"]
            elif event["type"] == "done":
                break
        return full_response


def prepare_messages(conversation_messages: List[dict]) -> List[BaseMessage]:
    """
    Convert stored message format to LangChain messages.

    Args:
        conversation_messages: List of dicts with 'role' and 'content' keys

    Returns:
        List of LangChain BaseMessage objects
    """
    messages = []
    for msg in conversation_messages:
        role = msg.get("role", "")
        content = msg.get("content", "")

        if role == "user":
            messages.append(HumanMessage(content=content))
        elif role == "assistant":
            messages.append(AIMessage(content=content))
        # Add more roles as needed

    return messages
