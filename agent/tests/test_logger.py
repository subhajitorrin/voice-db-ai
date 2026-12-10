import json
from voicedb_agent.telemetry import logger as telemetry_logger


def test_write_agent_log_creates_timestamped_json_line(tmp_path, monkeypatch):
    log_file = tmp_path / "voicedb-agent.log"
    monkeypatch.setattr(telemetry_logger, "LOG_DIR", tmp_path)
    monkeypatch.setattr(telemetry_logger, "AGENT_LOG_FILE", log_file)

    telemetry_logger.write_agent_log("USER_SPOKE", {"text": "Show top customers"})
    lines = log_file.read_text(encoding="utf-8").strip().splitlines()
    assert len(lines) == 1
    entry = json.loads(lines[0])
    assert entry["event"] == "USER_SPOKE"
    assert entry["source"] == "python-agent"
    assert entry["data"]["text"] == "Show top customers"
    assert "timestamp" in entry
