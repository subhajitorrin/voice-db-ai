from voicedb_agent.db.guardrails import validate_sql_ast


def test_allows_select_and_adds_default_limit():
    res = validate_sql_ast("SELECT id, name FROM customers", read_only=True, default_limit=25)
    assert res.allowed is True
    assert res.is_mutation is False
    assert res.is_destructive is False
    assert "LIMIT 25" in res.normalized_sql.upper()


def test_allows_aggregate_without_forced_limit():
    res = validate_sql_ast("SELECT COUNT(*) AS total FROM orders", read_only=True)
    assert res.allowed is True
    assert res.is_mutation is False


def test_blocks_writes_and_deletes_when_read_only_on():
    create_res = validate_sql_ast("CREATE TABLE users (id INT PRIMARY KEY)", read_only=True)
    assert create_res.allowed is False
    assert create_res.is_mutation is True

    del_res = validate_sql_ast("DELETE FROM orders WHERE id = 1", read_only=True)
    assert del_res.allowed is False
    assert del_res.is_destructive is True


def test_allows_create_and_update_when_read_only_off():
    create_res = validate_sql_ast(
        "CREATE TABLE users (id SERIAL PRIMARY KEY, name TEXT)", read_only=False
    )
    assert create_res.allowed is True
    assert create_res.is_mutation is True
    assert create_res.is_destructive is False

    upd_res = validate_sql_ast("UPDATE users SET name = 'Alex' WHERE id = 1", read_only=False)
    assert upd_res.allowed is True
    assert upd_res.is_mutation is True
    assert upd_res.is_destructive is False


def test_flags_delete_with_preview_sql_when_read_only_off():
    del_res = validate_sql_ast("DELETE FROM users WHERE id = 5", read_only=False)
    assert del_res.allowed is True
    assert del_res.is_destructive is True
    assert del_res.preview_sql is not None
    assert "SELECT * FROM users WHERE id = 5" in del_res.preview_sql


def test_blocks_multi_statement_injection():
    res = validate_sql_ast("SELECT * FROM customers; DROP TABLE orders;", read_only=False)
    assert res.allowed is False
