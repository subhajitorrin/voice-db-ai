# ---------------------------------------------------------------------------
# AST-Level SQL Guardrails (sqlglot)
# Blocks multi-statement injections, privileged commands, and enforces
# Read-Only mode or human-in-the-loop previews for destructive queries.
# ---------------------------------------------------------------------------
from dataclasses import dataclass
import sqlglot
from sqlglot import exp


PRIVILEGED_EXPRESSIONS = (
    exp.Grant,
    exp.Command,
)

DESTRUCTIVE_EXPRESSIONS = (
    exp.Delete,
    exp.Drop,
    exp.TruncateTable,
)

WRITE_EXPRESSIONS = (
    exp.Create,
    exp.Alter,
    exp.Insert,
    exp.Update,
    exp.Delete,
    exp.Drop,
    exp.TruncateTable,
)


@dataclass(frozen=True)
class SqlValidationResult:
    allowed: bool
    is_mutation: bool
    is_destructive: bool
    normalized_sql: str
    preview_sql: str | None = None
    reason: str = ""


def _build_delete_preview_sql(stmt: exp.Expression) -> str | None:
    """Build a safe SELECT preview query showing what DELETE/DROP/TRUNCATE will remove."""
    if isinstance(stmt, exp.Delete):
        table = stmt.this
        where = stmt.args.get("where")
        if table is not None:
            where_sql = f" {where.sql(dialect='postgres')}" if where else ""
            return f"SELECT * FROM {table.sql(dialect='postgres')}{where_sql} LIMIT 25"
    if isinstance(stmt, exp.Drop):
        table = stmt.this
        if table is not None:
            return f"SELECT * FROM {table.sql(dialect='postgres')} LIMIT 25"
    if isinstance(stmt, exp.TruncateTable):
        tables = stmt.args.get("expressions") or []
        if tables:
            return f"SELECT * FROM {tables[0].sql(dialect='postgres')} LIMIT 25"
    return None


def validate_sql_ast(
    sql: str,
    *,
    read_only: bool = True,
    default_limit: int = 50,
    inject_default_limit: bool = True,
) -> SqlValidationResult:
    """Parse PostgreSQL SQL into an AST and enforce read-only / delete-approval guardrails."""
    cleaned = sql.strip().rstrip(";")
    if not cleaned:
        return SqlValidationResult(False, False, False, "", reason="SQL statement is empty.")

    try:
        statements = sqlglot.parse(cleaned, read="postgres")
    except sqlglot.errors.ParseError as exc:
        return SqlValidationResult(False, False, False, cleaned, reason=f"SQL syntax error: {exc}")

    if len(statements) != 1 or statements[0] is None:
        return SqlValidationResult(
            False,
            False,
            False,
            cleaned,
            reason="Only a single SQL statement per turn is permitted.",
        )

    stmt = statements[0]

    for node in stmt.walk():
        if isinstance(node, PRIVILEGED_EXPRESSIONS):
            return SqlValidationResult(
                False,
                True,
                False,
                cleaned,
                reason=f"Privileged statement '{type(node).__name__}' is not permitted.",
            )

    is_destructive = isinstance(stmt, DESTRUCTIVE_EXPRESSIONS) or any(
        isinstance(node, DESTRUCTIVE_EXPRESSIONS) for node in stmt.walk()
    )
    is_mutation = is_destructive or isinstance(stmt, WRITE_EXPRESSIONS) or any(
        isinstance(node, WRITE_EXPRESSIONS) for node in stmt.walk()
    )

    if is_mutation and read_only:
        return SqlValidationResult(
            False,
            True,
            is_destructive,
            cleaned,
            reason="Blocked because Read-Only Mode is ON. Turn off Read-Only in the Voice Assistant to create, update, or delete.",
        )

    # Enforce safe LIMIT on non-aggregate top-level SELECT queries unless fetch_all is requested
    if inject_default_limit and isinstance(stmt, exp.Select) and stmt.args.get("limit") is None:
        has_agg = any(isinstance(n, exp.AggFunc) for n in stmt.walk())
        if not has_agg:
            stmt = stmt.limit(default_limit)

    preview_sql = _build_delete_preview_sql(stmt) if is_destructive else None

    return SqlValidationResult(
        allowed=True,
        is_mutation=is_mutation,
        is_destructive=is_destructive,
        normalized_sql=stmt.sql(dialect="postgres"),
        preview_sql=preview_sql,
    )
