# ---------------------------------------------------------------------------
# LangGraph SQL Agent Workflow
# Coordinates GPT-4o-mini reasoning with PostgreSQL tools & approval hooks.
# ---------------------------------------------------------------------------
import json
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import START, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition

from voicedb_agent.config import settings
from voicedb_agent.db.schema import list_tables
from voicedb_agent.graph.input_guardrail import check_input_guardrail
from voicedb_agent.graph.jev_client import jev_decide
from voicedb_agent.graph.state import SqlAgentState
from voicedb_agent.telemetry.logger import write_agent_log
from voicedb_agent.tools.sql_tools import ApprovalRequester, EventEmitter, build_sql_tools
from voicedb_agent.voice.prompts import build_sql_system_prompt

_llm_cache: dict[str, ChatOpenAI] = {}
_graph_cache: dict[tuple[str, bool, int | None, int | None], object] = {}


def _get_llm() -> ChatOpenAI:
    model = settings.openai_model
    llm = _llm_cache.get(model)
    if llm is None:
        llm = ChatOpenAI(
            model=model,
            api_key=settings.openrouter_api_key,
            base_url=settings.openrouter_base_url,
            temperature=0.1,
        )
        _llm_cache[model] = llm
    return llm


def create_sql_graph(
    connection_url: str,
    *,
    read_only: bool = True,
    emit_event: EventEmitter | None = None,
    request_delete_approval: ApprovalRequester | None = None,
):
    """Build a compiled LangGraph tool-calling workflow for PostgreSQL queries."""
    tools = build_sql_tools(
        connection_url,
        read_only=read_only,
        emit_event=emit_event,
        request_delete_approval=request_delete_approval,
    )

    llm = _get_llm().bind_tools(tools)

    base_system_prompt = build_sql_system_prompt(read_only)

    async def call_model(state: SqlAgentState):
        tables_hint = ""
        try:
            tables = await list_tables(connection_url)
            if tables:
                tables_hint = (
                    "\n\nAvailable tables (preloaded, no need to call get_schema_tables unless refreshing):\n"
                    + json.dumps(tables, default=str)
                )
        except Exception:
            pass
        msgs = [SystemMessage(content=base_system_prompt + tables_hint), *state["messages"]]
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
    request_delete_approval: ApprovalRequester | None = None,
) -> str:
    """Run a natural-language database question through the LangGraph SQL agent."""
    guardrail = await check_input_guardrail(question)
    if not guardrail.allowed:
        return guardrail.rejection_message

    question = guardrail.sanitized_text
    write_agent_log("LANGGRAPH_START", {"question": question, "readOnly": read_only})
    cache_key = (
        connection_url,
        read_only,
        id(emit_event) if emit_event is not None else None,
        id(request_delete_approval) if request_delete_approval is not None else None,
    )
    graph = _graph_cache.get(cache_key)
    if graph is None:
        graph = create_sql_graph(
            connection_url,
            read_only=read_only,
            emit_event=emit_event,
            request_delete_approval=request_delete_approval,
        )
        _graph_cache[cache_key] = graph
    final_state = await graph.ainvoke({"messages": [HumanMessage(content=question)]})
    last_message = final_state["messages"][-1]
    answer = str(last_message.content)

    # Optional Jev result verification: check if the answer addresses the user's question.
    if settings.openrouter_api_key:
        jev_resp = await jev_decide(
            state={"user_question": question, "agent_answer": answer},
            questions={
                "answers_question": {
                    "type": "noul",
                    "criteria": "The agent_answer directly and accurately addresses the user_question based on database results.",
                }
            },
        )
        if jev_resp and "answers_question" in jev_resp:
            prob = float(jev_resp["answers_question"].get("probability", 1.0))
            write_agent_log("JEV_VERIFICATION", {"question": question, "probability": prob})
            if prob < 0.5:
                answer += " (Note: Please double-check the generated SQL in the editor to verify this result.)"

    write_agent_log("LANGGRAPH_COMPLETE", {"question": question, "answer": answer})
    return answer
