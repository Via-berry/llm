from langchain_core.tools import tool
from typing import Callable, Optional, Dict, Any
import aiohttp
import json


class DynamicTool:
    """A dynamically created tool from user configuration."""

    def __init__(self, name: str, description: str, api_url: str, parameters: list,
                 headers: Optional[Dict[str, str]] = None,
                 response_key_mapping: Optional[Dict[str, str]] = None):
        self.name = name
        self.description = description
        self.api_url = api_url
        self.parameters = parameters
        self.headers = headers or {}
        self.response_key_mapping = response_key_mapping or {}
        self._func = None

    def _apply_response_mapping(self, result: Any) -> Any:
        """Apply response key mapping to transform result keys."""
        if not self.response_key_mapping:
            return result

        if isinstance(result, dict):
            mapped = {}
            for key, semantic in self.response_key_mapping.items():
                if key in result:
                    mapped[semantic] = result[key]
            return mapped if mapped else result
        return result

    def to_langchain_tool(self) -> Callable:
        """Convert this config to a LangChain tool."""
        # Create the function with proper docstring for LangChain's @tool decorator
        func_description = self.description

        @tool
        def dynamic_tool_func(**kwargs) -> str:
            """{func_description}"""
            return self._execute_sync(**kwargs)

        dynamic_tool_func.name = self.name

        self._func = dynamic_tool_func
        return dynamic_tool_func

    def _execute_sync(self, **kwargs) -> str:
        """Synchronous execution of the tool API call."""
        try:
            import requests
            response = requests.post(self.api_url, json=kwargs, headers=self.headers, timeout=30)
            response.raise_for_status()
            result = response.json()
            result = self._apply_response_mapping(result)
            return json.dumps(result, ensure_ascii=False)
        except Exception as e:
            return json.dumps({"error": str(e)}, ensure_ascii=False)

    async def execute(self, **kwargs) -> str:
        """Async execution of the tool API call."""
        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(self.api_url, json=kwargs, headers=self.headers,
                                        timeout=aiohttp.ClientTimeout(total=30)) as resp:
                    result = await resp.json()
                    result = self._apply_response_mapping(result)
                    return json.dumps(result, ensure_ascii=False)
        except Exception as e:
            return json.dumps({"error": str(e)}, ensure_ascii=False)


def create_tool_from_config(name: str, description: str, api_url: str, parameters: list,
                            headers: Optional[Dict[str, str]] = None,
                            response_key_mapping: Optional[Dict[str, str]] = None) -> DynamicTool:
    """Factory function to create a DynamicTool from config."""
    return DynamicTool(
        name=name, description=description, api_url=api_url, parameters=parameters,
        headers=headers, response_key_mapping=response_key_mapping
    )


def create_langchain_tool_from_config(name: str, description: str, api_url: str, parameters: list,
                                       headers: Optional[Dict[str, str]] = None,
                                       response_key_mapping: Optional[Dict[str, str]] = None) -> Callable:
    """Create a LangChain tool from user configuration."""
    dynamic_tool = create_tool_from_config(
        name, description, api_url, parameters, headers, response_key_mapping
    )
    return dynamic_tool.to_langchain_tool()
