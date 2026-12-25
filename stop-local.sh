#!/usr/bin/env bash

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Stopping active VoiceDB local servers..."
pkill -f "livekit-server --dev" 2>/dev/null || true
pkill -f "voicedb_agent.main" 2>/dev/null || true
lsof -ti:7880 | xargs kill -9 2>/dev/null || true
lsof -ti:3000 | xargs kill -9 2>/dev/null || true

# Close macOS Terminal windows opened for this project
osascript <<EOF 2>/dev/null || true
tell application "Terminal"
    set projectWindows to {}
    repeat with w in windows
        try
            set winName to name of w
            set winTabs to tabs of w
            repeat with t in winTabs
                set tabProcs to processes of t as string
                set tabTitle to custom title of t
                if winName contains "$ROOT_DIR" or winName contains "livekit-server" or winName contains "voicedb_agent" or winName contains "pnpm" or tabProcs contains "livekit-server" or tabProcs contains "voicedb_agent" or tabTitle contains "VoiceDB" then
                    set end of projectWindows to w
                    exit repeat
                end if
            end repeat
        end try
    end repeat
    repeat with w in projectWindows
        try
            close w saving no
        end try
    end repeat
end tell
EOF

sleep 1
echo "All VoiceDB local servers and terminals stopped."
