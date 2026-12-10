import fs from 'fs/promises';
import path from 'path';

const LOG_DIR = path.join(process.cwd(), 'logs');
const WEB_LOG_FILE = path.join(LOG_DIR, 'voicedb-web.log');

export async function writeServerLog(event: string, data: Record<string, unknown> = {}) {
  try {
    await fs.mkdir(LOG_DIR, { recursive: true });
    const entry = {
      timestamp: new Date().toISOString(),
      source: 'nextjs-api',
      event,
      data,
    };
    await fs.appendFile(WEB_LOG_FILE, JSON.stringify(entry) + '\n', 'utf8');
  } catch {
    // Do not interrupt API requests if file logging fails
  }
}
