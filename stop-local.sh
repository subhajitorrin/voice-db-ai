#!/usr/bin/env bash

echo "Stopping active VoiceDB local servers..."
pkill -f "livekit-server --dev" 2>/dev/null || true
pkill -f "voicedb_agent.main" 2>/dev/null || true
lsof -ti:7880 | xargs kill -9 2>/dev/null || true
lsof -ti:3000 | xargs kill -9 2>/dev/null || true

# Close macOS Terminal windows tagged with VoiceDB- custom titles
osascript <<EOF 2>/dev/null || true
tell application "Terminal"
    set projectWindows to {}
    repeat with w in windows
        try
            repeat with t in tabs of w
                if (custom title of t) starts with "VoiceDB-" then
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
