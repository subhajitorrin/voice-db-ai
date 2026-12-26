// ---------------------------------------------------------------------------
// LiveKit Room Token API
// Validates required AI/LiveKit env vars and mints an HS256 JWT for the browser.
// ---------------------------------------------------------------------------
import crypto from 'crypto';
import { NextResponse } from 'next/server';

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function signLiveKitJwt(params: {
  apiKey: string;
  apiSecret: string;
  identity: string;
  roomName: string;
  metadata?: string;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      exp: now + 3600,
      iss: params.apiKey,
      nbf: now - 10,
      sub: params.identity,
      metadata: params.metadata ?? '',
      video: {
        room: params.roomName,
        roomJoin: true,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      },
    })
  );
  const signature = crypto
    .createHmac('sha256', params.apiSecret)
    .update(`${header}.${payload}`)
    .digest();

  return `${header}.${payload}.${base64UrlEncode(signature)}`;
}

export async function POST(req: Request) {
  const livekitUrl =
    process.env.NEXT_PUBLIC_LIVEKIT_URL?.trim() || process.env.LIVEKIT_URL?.trim();
  const apiKey = process.env.LIVEKIT_API_KEY?.trim();
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();
  const deepgramKey = process.env.DEEPGRAM_API_KEY?.trim();
  const openrouterKey = process.env.OPENROUTER_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();

  const missingKeys: string[] = [];
  if (!livekitUrl) missingKeys.push('LIVEKIT_URL');
  if (!apiKey) missingKeys.push('LIVEKIT_API_KEY');
  if (!apiSecret) missingKeys.push('LIVEKIT_API_SECRET');
  if (!deepgramKey) missingKeys.push('DEEPGRAM_API_KEY');
  if (!openrouterKey) missingKeys.push('OPENROUTER_API_KEY');

  if (missingKeys.length > 0 || !livekitUrl || !apiKey || !apiSecret) {
    return NextResponse.json(
      {
        configured: false,
        missingKeys,
        message: `Missing required environment keys in root .env file: ${missingKeys.join(', ')}`,
      },
      { status: 200 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    roomName?: string;
    identity?: string;
    connectionUrl?: string;
    readOnly?: boolean;
  };

  const roomName = body.roomName?.trim() || `voicedb-${Date.now()}`;
  const identity = body.identity?.trim() || `user-${Math.random().toString(36).slice(2, 8)}`;

  const token = signLiveKitJwt({
    apiKey,
    apiSecret,
    identity,
    roomName,
    metadata: JSON.stringify({
      connectionUrl: body.connectionUrl ?? '',
      readOnly: Boolean(body.readOnly),
    }),
  });

  return NextResponse.json({
    configured: true,
    url: livekitUrl,
    roomName,
    identity,
    token,
  });
}
