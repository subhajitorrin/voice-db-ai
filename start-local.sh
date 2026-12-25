#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

# Stop any previously active local servers and close their terminals
"$ROOT_DIR/stop-local.sh"

echo "Opening 3 Terminal windows for LiveKit, Agent, and Web..."

osascript <<EOF
tell application "Terminal"
    set t1 to do script "cd '$ROOT_DIR' && livekit-server --dev --bind 0.0.0.0"
    set custom title of t1 to "VoiceDB-LiveKit"
    set t2 to do script "cd '$ROOT_DIR/agent' && set -a && [ -f ../.env ] && source ../.env && set +a && LIVEKIT_URL=ws://localhost:7880 LIVEKIT_API_KEY=devkey LIVEKIT_API_SECRET=secret VOICEDB_LOG_FILE='$ROOT_DIR/voicedb-debug.log' uv run python -m voicedb_agent.main start"
    set custom title of t2 to "VoiceDB-Agent"
    set t3 to do script "cd '$ROOT_DIR' && set -a && [ -f .env ] && source .env && set +a && LIVEKIT_URL=ws://localhost:7880 NEXT_PUBLIC_LIVEKIT_URL=ws://localhost:7880 LIVEKIT_API_KEY=devkey LIVEKIT_API_SECRET=secret VOICEDB_LOG_FILE='$ROOT_DIR/voicedb-debug.log' pnpm dev"
    set custom title of t3 to "VoiceDB-Web"
    activate
end tell
EOF
