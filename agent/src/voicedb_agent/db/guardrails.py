from dataclasses import dataclass
import sqlglot
from sqlglot import exp


FORBIDDEN_EXPRESSIONS = (
    exp.Drop,
    exp.Alter,
    exp.Create,
    exp.TruncateTable,
    exp.Grant,
    exp.Command,
)

MUTATION_EXPRESSIONS = (
    exp.Insert,
    exp.Update,
    exp.Delete,
)


@dataclass(frozen=True)
class SqlValidationResult:
    allowed: bool
    is_mutation: bool
    normalized_sql: str
    reason: str = ""


def validate_sql_ast(
    sql: str,
    *,
    read_only: bool = True,
    default_limit: int = 50,
) -> SqlValidationResult:
    """Parse PostgreSQL SQL into an AST and enforce safety guardrails."""
    cleaned = sql.strip().rstrip(";")
    if not cleaned:
        return SqlValidationResult(False, False, "", "SQL statement is empty.")

    try:
        statements = sqlglot.parse(cleaned, read="postgres")
    except sqlglot.errors.ParseError as exc:
        return SqlValidationResult(False, False, cleaned, f"SQL syntax error: {exc}")

    if len(statements) != 1 or statements[0] is None:
        return SqlValidationResult(
            False,
            False,
            cleaned,
            "Only a single SQL statement per turn is permitted.",
        )

    stmt = statements[0]

    for node in stmt.walk():
        if isinstance(node, FORBIDDEN_EXPRESSIONS):
            return SqlValidationResult(
                False,
                True,
                cleaned,
                f"DDL or privileged statement '{type(node).__name__}' is blocked.",
            )

    is_mutation = isinstance(stmt, MUTATION_EXPRESSIONS) or any(
        isinstance(node, MUTATION_EXPRESSIONS) for node in stmt.walk()
    )

    if is_mutation and read_only:
        return SqlValidationResult(
            False,
            True,
            cleaned,
            "Blocked by read-only guardrail: write statements require confirmation.",
        )

    # Enforce safe LIMIT on non-aggregate top-level SELECT queries
    if isinstance(stmt, exp.Select) and stmt.args.get("limit") is None:
        has_agg = any(isinstance(n, exp.AggFunc) for n in stmt.walk())
        if not has_agg:
            stmt = stmt.limit(default_limit)

    return SqlValidationResult(
        allowed=True,
        is_mutation=is_mutation,
        normalized_sql=stmt.sql(dialect="postgres"),
    )
