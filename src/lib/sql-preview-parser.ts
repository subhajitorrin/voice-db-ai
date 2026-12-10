import type { LiveWorkspaceAction, QueryResultSet } from '@/types';

export interface ParsedSqlPreview {
  action: LiveWorkspaceAction;
  tableName?: string;
  syntheticResults?: QueryResultSet;
}

function cleanIdent(raw: string): string {
  return raw.replace(/^["'`]+|["'`]+$/g, '').split('.').pop() ?? raw;
}

/**
 * Lightweight SQL parser for real-time live table animations.
 * Extracts the SQL verb, target table name, and preview columns/rows for CREATE / INSERT.
 */
export function parseSqlForLiveView(sql?: string): ParsedSqlPreview {
  if (!sql || !sql.trim()) {
    return { action: 'OTHER' };
  }

  const trimmed = sql.trim();
  const verbMatch = trimmed.match(/^([A-Za-z]+)/);
  const rawVerb = verbMatch?.[1]?.toUpperCase() ?? 'OTHER';

  const action: LiveWorkspaceAction =
    rawVerb === 'SELECT' ||
    rawVerb === 'CREATE' ||
    rawVerb === 'INSERT' ||
    rawVerb === 'UPDATE' ||
    rawVerb === 'DELETE' ||
    rawVerb === 'ALTER'
      ? rawVerb
      : 'OTHER';

  let tableName: string | undefined;
  if (action === 'CREATE') {
    const m = trimmed.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s(]+)/i);
    if (m?.[1]) tableName = cleanIdent(m[1]);
  } else if (action === 'INSERT') {
    const m = trimmed.match(/INSERT\s+INTO\s+([^\s(]+)/i);
    if (m?.[1]) tableName = cleanIdent(m[1]);
  } else if (action === 'UPDATE') {
    const m = trimmed.match(/UPDATE\s+([^\s]+)/i);
    if (m?.[1]) tableName = cleanIdent(m[1]);
  } else if (action === 'DELETE') {
    const m = trimmed.match(/DELETE\s+FROM\s+([^\s;]+)/i);
    if (m?.[1]) tableName = cleanIdent(m[1]);
  } else if (action === 'ALTER') {
    const m = trimmed.match(/ALTER\s+TABLE\s+([^\s]+)/i);
    if (m?.[1]) tableName = cleanIdent(m[1]);
  } else if (action === 'SELECT') {
    const m = trimmed.match(/\bFROM\s+([^\s,;()]+)/i);
    if (m?.[1]) tableName = cleanIdent(m[1]);
  }

  if (action === 'CREATE') {
    const bodyMatch = trimmed.match(/CREATE\s+TABLE\s+[^(]+\(([\s\S]+)\)\s*;?$/i);
    if (bodyMatch?.[1]) {
      const parts = splitTopLevelCommas(bodyMatch[1]);
      const cols: { name: string; type: string }[] = [];
      const sampleRow: Record<string, string> = {};

      for (const part of parts) {
        const line = part.trim();
        if (!line || /^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)\b/i.test(line)) {
          continue;
        }
        const tokens = line.split(/\s+/);
        const colName = cleanIdent(tokens[0] ?? '');
        const colType = (tokens[1] ?? 'TEXT').toUpperCase();
        if (colName) {
          cols.push({ name: colName, type: colType });
          sampleRow[colName] = colType.includes('INT') || colType.includes('SERIAL') ? 'auto' : 'ready';
        }
      }

      if (cols.length > 0) {
        return {
          action,
          tableName,
          syntheticResults: {
            columns: cols,
            rows: [sampleRow],
            rowCount: 1,
            executionTimeMs: 0,
          },
        };
      }
    }
  }

  if (action === 'INSERT') {
    const insertMatch = trimmed.match(
      /INSERT\s+INTO\s+[^\s(]+\s*\(([^)]+)\)\s*VALUES\s*([\s\S]+?);?$/i
    );
    if (insertMatch?.[1] && insertMatch?.[2]) {
      const colNames = splitTopLevelCommas(insertMatch[1]).map((c) => cleanIdent(c.trim()));
      const tupleMatches = [...insertMatch[2].matchAll(/\(([^()]*)\)/g)];
      const rows: Record<string, string | number | boolean | null>[] = [];

      for (const tuple of tupleMatches.slice(0, 12)) {
        const vals = splitTopLevelCommas(tuple[1] ?? '');
        const row: Record<string, string | number | boolean | null> = {};
        colNames.forEach((col, idx) => {
          const rawVal = (vals[idx] ?? '').trim();
          if (/^null$/i.test(rawVal)) {
            row[col] = null;
          } else if (/^'(.*)'$/.test(rawVal)) {
            row[col] = rawVal.slice(1, -1);
          } else if (/^-?\d+(\.\d+)?$/.test(rawVal)) {
            row[col] = Number(rawVal);
          } else {
            row[col] = rawVal;
          }
        });
        rows.push(row);
      }

      if (colNames.length > 0 && rows.length > 0) {
        return {
          action,
          tableName,
          syntheticResults: {
            columns: colNames.map((name) => ({ name, type: 'text' })),
            rows,
            rowCount: rows.length,
            executionTimeMs: 0,
          },
        };
      }
    }
  }

  return { action, tableName };
}

function splitTopLevelCommas(input: string): string[] {
  const result: string[] = [];
  let current = '';
  let depth = 0;
  let inSingleQuote = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === "'" && input[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      current += ch;
    } else if (!inSingleQuote) {
      if (ch === '(') depth += 1;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        result.push(current);
        current = '';
        continue;
      }
      current += ch;
    } else {
      current += ch;
    }
  }
  if (current.trim()) result.push(current);
  return result;
}
