import json
from typing import List, Optional, AsyncIterator, Union
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage, ToolMessage
from langchain_core.tools import BaseTool
from langchain_core.utils.function_calling import convert_to_openai_function
import asyncio
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))

from tools.registry import DynamicTool


class ChatChain:
    """Handles chat interactions with tool calling support and streaming."""

    def __init__(self, api_key: str = None, base_url: str = None, model_id: str = "Pro", temperature: float = 0.7):
        self.api_key = api_key
        self.base_url = base_url or "https://api.siliconflow.cn/v1"
        self.model_id = model_id
        self.temperature = temperature
        self.llm = None

    @classmethod
    def from_model_config(cls, model_config: dict):
        """Create ChatChain from a model config dict."""
        return cls(
            api_key=model_config.get("api_key"),
            base_url=model_config.get("base_url"),
            model_id=model_config.get("model_id", "Pro"),
            temperature=model_config.get("temperature", 0.7),
        )

    def get_llm(self, temperature: float = None):
        """Get or create LLM instance."""
        return ChatOpenAI(
            model=self.model_id,
            base_url=self.base_url,
            api_key=self.api_key,
            temperature=temperature if temperature is not None else self.temperature,
            streaming=True,
        )

    async def chat_stream(
        self,
        messages: List,
        tools: List[DynamicTool],
    ) -> AsyncIterator[dict]:
        """
        Main chat method that handles tool calling with streaming.

        Yields events:
        - {"type": "token", "content": "..."} for streaming tokens
        - {"type": "tool_call", "name": "...", "args": {...}} when a tool is triggered
        - {"type": "tool_result", "tool_call_id": "...", "result": "..."} after tool execution
        - {"type": "done"} when complete
        - {"type": "error", "message": "..."} on error
        """
        if not messages:
            yield {"type": "error", "message": "No messages provided"}
            return

        try:
            # Convert DynamicTools to LangChain tools
            lc_tools = []
            for dt in tools:
                lc_tool = dt.to_langchain_tool()
                lc_tools.append(lc_tool)

            # Create LLM instances
            llm = self.get_llm()
            llm_with_tools = llm.bind_tools(lc_tools)

            # Non-streaming LLM for tool call detection (some APIs don't stream tool calls)
            llm_non_streaming = ChatOpenAI(
                model=self.model_id,
                base_url=self.base_url,
                api_key=self.api_key,
                temperature=self.temperature,
                streaming=False,
            )
            llm_non_streaming_with_tools = llm_non_streaming.bind_tools(lc_tools)

            # Process conversation with potential tool calls
            current_messages = list(messages)
            max_tool_iterations = 5  # Prevent infinite loops

            for iteration in range(max_tool_iterations):
                # First check for tool calls using non-streaming (to handle APIs that don't stream tool calls)
                tool_calls_from_response = []
                response_content = ""

                # Use non-streaming to detect tool calls
                non_stream_response = await llm_non_streaming_with_tools.ainvoke(current_messages)
                if non_stream_response.tool_calls:
                    tool_calls_from_response = non_stream_response.tool_calls
                response_content = non_stream_response.content or ""

                # If no tool calls, stream the response content
                if not tool_calls_from_response:
                    # Stream the content
                    if response_content:
                        # Yield all content at once since we're using non-streaming for detection
                        yield {"type": "token", "content": response_content}

                    ai_message = AIMessage(content=response_content)
                    if iteration == 0:
                        current_messages.append(ai_message)
                    else:
                        current_messages.append(AIMessage(content=response_content))
                    yield {"type": "done"}
                    return

                # There are tool calls - execute them
                ai_message = AIMessage(content=response_content)
                ai_message.tool_calls = tool_calls_from_response
                current_messages.append(ai_message)

                for tc in tool_calls_from_response:
                    tool_name = tc.get('function', {}).get('name') or tc.get('name', '')
                    raw_args = tc.get('function', {}).get('arguments') or tc.get('args', '{}')

                    # Parse arguments
                    if isinstance(raw_args, str):
                        try:
                            tool_args = json.loads(raw_args)
                        except json.JSONDecodeError:
                            tool_args = {}
                    else:
                        tool_args = raw_args if isinstance(raw_args, dict) else {}

                    yield {"type": "tool_call", "name": tool_name, "args": tool_args, "id": tc.get('id', '')}

                    # Find and execute the tool
                    tool_result = None
                    for dt in tools:
                        if dt.name == tool_name:
                            tool_result = await dt.execute(**tool_args)
                            break

                    if tool_result is None:
                        tool_result = json.dumps({"error": f"Tool {tool_name} not found"})

                    yield {"type": "tool_result", "tool_call_id": tc.get('id', ''), "result": tool_result}

                    # Add tool message to conversation
                    current_messages.append(ToolMessage(
                        content=tool_result,
                        tool_call_id=tc.get('id', '')
                    ))

                # Continue to next iteration to get the final response

            # Max iterations reached
            yield {"type": "error", "message": "Max tool iterations reached"}

        except Exception as e:
            yield {"type": "error", "message": str(e)}


def create_chat_chain(api_key: str = None, base_url: str = None, model_id: str = "Pro",
                       temperature: float = 0.7) -> ChatChain:
    """Factory function to create a ChatChain instance."""
    return ChatChain(api_key=api_key, base_url=base_url, model_id=model_id, temperature=temperature)
