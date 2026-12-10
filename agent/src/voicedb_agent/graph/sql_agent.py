from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import START, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition

from voicedb_agent.config import settings
from voicedb_agent.graph.state import SqlAgentState
from voicedb_agent.telemetry.logger import write_agent_log
from voicedb_agent.tools.sql_tools import EventEmitter, build_sql_tools
from voicedb_agent.voice.prompts import SQL_REASONING_SYSTEM_PROMPT


def create_sql_graph(
    connection_url: str,
    *,
    read_only: bool = True,
    emit_event: EventEmitter | None = None,
):
    """Build a compiled LangGraph tool-calling workflow for PostgreSQL queries."""
    tools = build_sql_tools(
        connection_url,
        read_only=read_only,
        emit_event=emit_event,
    )

    llm = ChatOpenAI(
        model=settings.openai_model,
        api_key=settings.openai_api_key,
        temperature=0.1,
    ).bind_tools(tools)

    async def call_model(state: SqlAgentState):
        msgs = [SystemMessage(content=SQL_REASONING_SYSTEM_PROMPT), *state["messages"]]
        response = await llm.ainvoke(msgs)
        write_agent_log(
            "LANGGRAPH_LLM_STEP",
            {
                "content": str(response.content),
                "toolCalls": getattr(response, "tool_calls", []),
            },
        )
        return {"messages": [response]}

    builder = StateGraph(SqlAgentState)
    builder.add_node("agent", call_model)
    builder.add_node("tools", ToolNode(tools))
    builder.add_edge(START, "agent")
    builder.add_conditional_edges("agent", tools_condition)
    builder.add_edge("tools", "agent")

    return builder.compile()


async def run_sql_question(
    question: str,
    connection_url: str,
    *,
    read_only: bool = True,
    emit_event: EventEmitter | None = None,
) -> str:
    """Run a natural-language database question through the LangGraph SQL agent."""
    write_agent_log("LANGGRAPH_START", {"question": question, "readOnly": read_only})
    graph = create_sql_graph(
        connection_url,
        read_only=read_only,
        emit_event=emit_event,
    )
    final_state = await graph.ainvoke({"messages": [HumanMessage(content=question)]})
    last_message = final_state["messages"][-1]
    answer = str(last_message.content)
    write_agent_log("LANGGRAPH_COMPLETE", {"question": question, "answer": answer})
    return answer
