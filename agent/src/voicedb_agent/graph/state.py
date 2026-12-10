from typing import Annotated, TypedDict
from langchain_core.messages import BaseMessage
from langgraph.graph.message import add_messages


class SqlAgentState(TypedDict):
    """State passed through the LangGraph SQL reasoning workflow."""

    messages: Annotated[list[BaseMessage], add_messages]
