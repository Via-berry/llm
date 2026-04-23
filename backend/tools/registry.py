from langchain_core.tools import tool
from typing import Callable, Optional, Dict, Any
from pydantic import BaseModel, Field, create_model
import aiohttp
import json


class DynamicTool:
    """A dynamically created tool from user configuration."""

    def __init__(self, name: str, description: str, api_url: str, parameters: Optional[Dict] = None,
                 headers: Optional[Dict[str, str]] = None,
                 response_key_mapping: Optional[Dict[str, str]] = None):
        self.name = name
        self.description = description
        self.api_url = api_url
        self.parameters = parameters  # JSON Schema format
        self.headers = headers or {}
        self.response_key_mapping = response_key_mapping or {}
        self._func = None
        self._schema_model = None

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

    def _create_schema_model(self) -> Optional[type[BaseModel]]:
        """Create a Pydantic model from JSON Schema parameters."""
        if not self.parameters or not isinstance(self.parameters, dict):
            return None

        schema = self.parameters
        properties = schema.get('properties', {})
        required = schema.get('required', [])

        if not properties:
            return None

        type_mapping = {
            'string': str,
            'number': float,
            'integer': int,
            'boolean': bool,
            'object': dict,
            'array': list,
        }

        model_fields = {}
        for prop_name, prop_def in properties.items():
            prop_type = prop_def.get('type', 'string')
            description = prop_def.get('description', '')
            python_type = type_mapping.get(prop_type, str)
            is_required = prop_name in required
            default = ... if is_required else None
            model_fields[prop_name] = (python_type, Field(default=default, description=description))

        if not model_fields:
            return None

        self._schema_model = create_model(
            f"{self.name}Schema",
            **model_fields
        )
        return self._schema_model

    def to_langchain_tool(self) -> Callable:
        """Convert this config to a LangChain tool using JSON Schema."""
        func_description = self.description

        # Create schema model from JSON Schema
        schema_model = self._create_schema_model()

        if schema_model:
            @tool(args_schema=schema_model)
            def dynamic_tool_func(**kwargs) -> str:
                """{func_description}"""
                return self._execute_sync(**kwargs)
        else:
            @tool
            def dynamic_tool_func(**kwargs) -> str:
                """{func_description}"""
                return self._execute_sync(**kwargs)

        dynamic_tool_func.name = self.name
        dynamic_tool_func.description = func_description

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


def create_tool_from_config(name: str, description: str, api_url: str, parameters: Optional[Dict] = None,
                            headers: Optional[Dict[str, str]] = None,
                            response_key_mapping: Optional[Dict[str, str]] = None) -> DynamicTool:
    """Factory function to create a DynamicTool from config."""
    return DynamicTool(
        name=name, description=description, api_url=api_url, parameters=parameters,
        headers=headers, response_key_mapping=response_key_mapping
    )


def create_langchain_tool_from_config(name: str, description: str, api_url: str, parameters: Optional[Dict] = None,
                                       headers: Optional[Dict[str, str]] = None,
                                       response_key_mapping: Optional[Dict[str, str]] = None) -> Callable:
    """Create a LangChain tool from user configuration."""
    dynamic_tool = create_tool_from_config(
        name, description, api_url, parameters, headers, response_key_mapping
    )
    return dynamic_tool.to_langchain_tool()
