import fs from 'fs/promises';
import path from 'path';

const LOG_FILE =
  process.env.VOICEDB_LOG_FILE?.trim() || path.join(process.cwd(), 'voicedb-debug.log');

export async function writeServerLog(event: string, data: Record<string, unknown> = {}) {
  try {
    await fs.mkdir(path.dirname(LOG_FILE), { recursive: true });
    const entry = {
      timestamp: new Date().toISOString(),
      source: 'nextjs-api',
      event,
      data,
    };
    await fs.appendFile(LOG_FILE, JSON.stringify(entry) + '\n', 'utf8');
  } catch {
    // Do not interrupt API requests if file logging fails
  }
}
