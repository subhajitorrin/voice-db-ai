from voicedb_agent.db.guardrails import validate_sql_ast


def test_allows_select_and_adds_default_limit():
    res = validate_sql_ast("SELECT id, name FROM customers", read_only=True, default_limit=25)
    assert res.allowed is True
    assert res.is_mutation is False
    assert "LIMIT 25" in res.normalized_sql.upper()


def test_allows_aggregate_without_forced_limit():
    res = validate_sql_ast("SELECT COUNT(*) AS total FROM orders", read_only=True)
    assert res.allowed is True
    assert res.is_mutation is False


def test_blocks_drop_and_delete_in_readonly():
    drop_res = validate_sql_ast("DROP TABLE orders", read_only=True)
    assert drop_res.allowed is False

    del_res = validate_sql_ast("DELETE FROM orders WHERE id = 1", read_only=True)
    assert del_res.allowed is False
    assert del_res.is_mutation is True


def test_blocks_multi_statement_injection():
    res = validate_sql_ast("SELECT * FROM customers; DROP TABLE orders;", read_only=True)
    assert res.allowed is False
