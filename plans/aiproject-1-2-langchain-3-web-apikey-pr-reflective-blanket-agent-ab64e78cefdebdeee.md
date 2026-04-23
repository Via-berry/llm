# LangChain Tool Calling Mechanism Research

## 1. Defining Tools with @tool Decorator

```python
from langchain_core.tools import tool

@tool
def get_weather(location: str) -> str:
    """Get the current weather for a specified location."""
    return f"The weather in {location} is sunny."

@tool
def calculator(expression: str) -> str:
    """Evaluate a mathematical expression."""
    return str(eval(expression))
```

Key points:
- The `@tool` decorator converts a function into a LangChain Tool instance
- The docstring becomes the tool description (used by the model to decide when to call the tool)
- Type hints define the tool schema (OpenAI function calling format)
- For structured output, use `StructuredTool` or `BaseTool` classes directly

## 2. Binding Tools with .bind_tools()

```python
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model="gpt-4o")

# Simple binding - tools are auto-injected into the model call
tools = [get_weather, calculator]
llm_with_tools = llm.bind_tools(tools)

# With strict mode (OpenAI)
llm_with_tools = llm.bind_tools(tools, strict=True)

# For Anthropic models that use tool_use instead of function_call
llm_with_tools = llm.bind_tools(tools, parallel_tool_calls=False)
```

## 3. Handling Tool Calls in Conversation with Proper Context

```python
from langchain_core.messages import HumanMessage, AIMessage, ToolMessage

# Define tools
@tool
def get_weather(location: str) -> str:
    """Get the current weather for a specified location."""
    return f"The weather in {location} is sunny."

# Bind tools to model
llm = ChatOpenAI(model="gpt-4o")
llm_with_tools = llm.bind_tools([get_weather])

# First turn - model generates a tool call
messages = [HumanMessage(content="What's the weather in Boston?")]
response = llm_with_tools.invoke(messages)

# messages now contains AIMessage with tool_calls
# response.additional_kwargs['tool_calls'] contains the tool call details

# Execute the tool
tool_call_id = response.tool_calls[0]['id']
tool_name = response.tool_calls[0]['name']
tool_args = response.tool_calls[0]['args']

# Call the tool
tool_result = get_weather.invoke(tool_args)

# Add tool result back to conversation
messages.append(response)  # Add AIMessage with tool_calls
messages.append(ToolMessage(
    content=tool_result,
    tool_call_id=tool_call_id
))

# Second turn - model generates final response
final_response = llm_with_tools.invoke(messages)
```

## 4. Streaming with Tool Calls (Mid-Stream Detection)

LangChain supports streaming with tool call detection. The key is using `AIMessageChunk`:

```python
from langchain_core.messages import AIMessageChunk

# Stream with tool call detection
full_content = ""
full_tool_calls = []

for chunk in llm_with_tools.stream(messages):
    if isinstance(chunk, AIMessageChunk):
        # Content accumulates in chunk.content
        if chunk.content:
            full_content += chunk.content

        # Tool calls appear in chunk.tool_calls
        if chunk.tool_calls:
            full_tool_calls.extend(chunk.tool_calls)

# After streaming, assemble the complete response
if full_tool_calls:
    response = AIMessage(
        content=full_content,
        tool_calls=full_tool_calls
    )
```

For OpenAI models with streaming tool calls:

```python
# OpenAI streams tool_call chunks in additional_kwargs
for event in llm_with_tools.stream(messages):
    if event.content:
        print(event.content, end="", flush=True)

    # Tool call info comes through tool_calls or additional_kwargs
    if hasattr(event, 'tool_calls') and event.tool_calls:
        for tc in event.tool_calls:
            print(f"\n[Tool call detected]: {tc}")
```

## 5. Message Format for Conversation History with Tools

LangChain uses this message format for tool calls:

```python
# AIMessage with tool_calls
AIMessage(
    content="...",  # Optional display text
    tool_calls=[
        {
            "name": "get_weather",
            "args": {"location": "Boston"},
            "id": "tool_call_id_123",  # Unique per tool call
            "type": "tool_call"
        }
    ]
)

# ToolMessage - response from tool execution
ToolMessage(
    content="The weather in Boston is sunny.",
    tool_call_id="tool_call_id_123",  # Must match the id from AIMessage
    name="get_weather"  # Optional, but helps with auditing
)

# For parallel tool calls (multiple tools at once)
ToolMessage(
    content=tool_result,
    tool_call_id=tool_call_id
)

# For tool call failures
ToolMessage(
    content="Error: Location not found",
    tool_call_id=tool_call_id,
    status="error"  # or "failed"
)
```

Message history structure:
```python
messages = [
    HumanMessage(content="What's weather in Boston and NYC?"),
    AIMessage(
        content="I'll check the weather for both cities.",
        tool_calls=[
            {"name": "get_weather", "args": {"location": "Boston"}, "id": "tc1", "type": "tool_call"},
            {"name": "get_weather", "args": {"location": "NYC"}, "id": "tc2", "type": "tool_call"}
        ]
    ),
    ToolMessage(content="Boston: 72F and sunny", tool_call_id="tc1"),
    ToolMessage(content="NYC: 68F and cloudy", tool_call_id="tc2"),
    # Model continues with final response
]
```

## 6. Handling Tool Call Results and Feeding Back to Model

### Complete Tool Calling Loop Pattern:

```python
from langchain_core.messages import HumanMessage, AIMessage, ToolMessage
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI

@tool
def get_weather(location: str) -> str:
    """Get weather for a location."""
    return f"Weather in {location}: 72F, sunny"

llm = ChatOpenAI(model="gpt-4o")
llm_with_tools = llm.bind_tools([get_weather])

def run_conversation(user_input: str, conversation_history: list = None):
    messages = conversation_history or []
    messages.append(HumanMessage(content=user_input))

    # First call - model decides to call tools
    response = llm_with_tools.invoke(messages)

    if hasattr(response, 'tool_calls') and response.tool_calls:
        messages.append(response)

        # Execute all tool calls
        for tool_call in response.tool_calls:
            tool_name = tool_call['name']
            tool_args = tool_call['args']
            tool_call_id = tool_call['id']

            # Find and invoke the tool
            result = next(t for t in [get_weather] if t.name == tool_name).invoke(tool_args)

            # Add tool result
            messages.append(ToolMessage(
                content=str(result),
                tool_call_id=tool_call_id,
                name=tool_name
            ))

        # Second call - model generates final response with tool results
        final_response = llm_with_tools.invoke(messages)
        messages.append(final_response)
        return final_response, messages
    else:
        messages.append(response)
        return response, messages

# Usage
response, history = run_conversation("What's the weather in Boston?")
```

### With Streaming (stream mode with tool detection):

```python
from langchain_core.messages import AIMessageChunk

def stream_with_tools(user_input: str):
    messages = [HumanMessage(content=user_input)]
    accumulated_content = ""
    accumulated_tool_calls = []

    # Stream the response
    stream = llm_with_tools.stream(messages)

    for chunk in stream:
        if isinstance(chunk, AIMessageChunk):
            if chunk.content:
                accumulated_content += chunk.content
                print(chunk.content, end="", flush=True)

            if chunk.tool_calls:
                for tc in chunk.tool_calls:
                    # Find if this tool_call already exists (update vs append)
                    existing = next(
                        (i for i, t in enumerate(accumulated_tool_calls)
                         if t.get('id') == tc.get('id')),
                        None
                    )
                    if existing is not None:
                        accumulated_tool_calls[existing] = tc
                    else:
                        accumulated_tool_calls.append(tc)

    # If tool calls were made, execute and continue
    if accumulated_tool_calls:
        # Create full AIMessage from accumulated data
        full_response = AIMessage(
            content=accumulated_content,
            tool_calls=accumulated_tool_calls
        )
        messages.append(full_response)

        # Execute tools and add results
        for tc in accumulated_tool_calls:
            tool_result = get_weather.invoke(tc['args'])
            messages.append(ToolMessage(
                content=tool_result,
                tool_call_id=tc['id'],
                name=tc['name']
            ))

        # Stream final response
        for chunk in llm_with_tools.stream(messages):
            if hasattr(chunk, 'content') and chunk.content:
                print(chunk.content, end="", flush=True)
```

## Key LCEL Patterns

### Using tools with create_react_agent:
```python
from langchain import hub
from langchain.agents import AgentExecutor, create_react_agent

agent = create_react_agent(llm, tools)
agent_executor = AgentExecutor(agent=agent, tools=tools)

result = agent_executor.invoke({"input": "What's the weather in Boston?"})
```

### Using tool_messagegraph for multi-turn:
```python
from langgraph.prebuilt import ToolNode

# Create a graph with tool calling
from langgraph.graph import StateGraph, MessagesState

graph = StateGraph(MessagesState)

def call_model(state):
    response = llm_with_tools.invoke(state["messages"])
    return {"messages": [response]}

def execute_tools(state):
    tool_calls = state["messages"][-1].tool_calls
    results = [get_weather.invoke(tc["args"]) for tc in tool_calls]
    tool_messages = [
        ToolMessage(content=str(r), tool_call_id=tc["id"], name=tc["name"])
        for r, tc in zip(results, tool_calls)
    ]
    return {"messages": tool_messages}

# Build graph with conditional edges for tool calling
```

## Summary of Key Points

1. **@tool decorator**: Converts functions to Tool instances with schema from type hints
2. **bind_tools()**: Attaches tools to chat model for function calling
3. **Message format**: AIMessage with `tool_calls` list, ToolMessage with matching `tool_call_id`
4. **Streaming**: Use `AIMessageChunk` and accumulate `content` + `tool_calls` from chunks
5. **Tool call execution**: Extract from `response.tool_calls`, execute, wrap result in `ToolMessage`
6. **Conversation history**: Interleave HumanMessage, AIMessage (with tool_calls), ToolMessage