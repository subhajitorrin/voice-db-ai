import { NextResponse } from "next/server";
import { exec } from "node:child_process";
import { promisify } from "node:util";

const execAsync = promisify(exec);

async function checkOpenRouter(): Promise<boolean> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return false;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/auth/key", {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function checkDeepgram(): Promise<boolean> {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) return false;
  try {
    const res = await fetch("https://api.deepgram.com/v1/projects", {
      headers: { Authorization: `Token ${apiKey}` },
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function checkLiveKit(): Promise<boolean> {
  const rawUrl = process.env.LIVEKIT_URL || "http://localhost:7880";
  const httpUrl = rawUrl
    .replace(/^wss:\/\//, "https://")
    .replace(/^ws:\/\//, "http://");
  try {
    const res = await fetch(httpUrl, {
      signal: AbortSignal.timeout(3000),
    });
    return res.status < 500;
  } catch {
    return false;
  }
}

async function checkPythonAgent(): Promise<boolean> {
  try {
    const { stdout } = await execAsync("pgrep -f voicedb_agent");
    return stdout.trim().length > 0;
  } catch {
    return false;
  }
}

export async function GET() {
  const [openrouter, deepgram, livekit, pythonAgent] = await Promise.all([
    checkOpenRouter(),
    checkDeepgram(),
    checkLiveKit(),
    checkPythonAgent(),
  ]);

  return NextResponse.json({
    nextjs: true,
    livekit,
    pythonAgent,
    sileroVad: pythonAgent,
    deepgram,
    openrouter,
  });
}
