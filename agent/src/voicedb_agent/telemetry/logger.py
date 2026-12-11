from datetime import datetime
import json
import os
from pathlib import Path
from typing import Any

# Store logs in <repo-root>/voicedb-debug.log (or VOICEDB_LOG_FILE)
_REPO_ROOT = Path(__file__).resolve().parents[4]
AGENT_LOG_FILE = Path(os.environ.get("VOICEDB_LOG_FILE") or (_REPO_ROOT / "voicedb-debug.log"))


def write_agent_log(event: str, data: dict[str, Any] | None = None) -> None:
    """Append a timestamped JSON-line event to voicedb-debug.log."""
    try:
        AGENT_LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
        ts = datetime.now().astimezone().isoformat(timespec="milliseconds")
        entry = {
            "timestamp": ts,
            "source": "python-agent",
            "event": event,
            "data": data or {},
        }
        with AGENT_LOG_FILE.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry, default=str, ensure_ascii=False) + "\n")
    except Exception:
        # Never crash the real-time voice loop because of disk logging
        pass
