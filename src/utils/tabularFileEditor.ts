export interface TabularDataState {
  columns: string[];
  rows: Array<Record<string, string | number | boolean | null>>;
  format: 'csv' | 'json-array';
  rootWrapperKey?: string;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseCsvToTabular(text: string): TabularDataState | null {
  const lines = text.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;

  const first = lines[0];
  const delimiter =
    (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const columns = splitCsvLine(first, delimiter).map((c) => c.trim());
  if (columns.length === 0) return null;

  const rows = lines.slice(1).map((line) => {
    const cells = splitCsvLine(line, delimiter);
    const rec: Record<string, string | number | boolean | null> = {};
    columns.forEach((col, idx) => {
      const val = cells[idx] ?? '';
      rec[col] = val;
    });
    return rec;
  });

  return { columns, rows, format: 'csv' };
}

export function serializeTabularToCsv(state: TabularDataState): string {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  return [
    state.columns.map(esc).join(','),
    ...state.rows.map((r) => state.columns.map((c) => esc(r[c])).join(',')),
  ].join('\n');
}

export function parseJsonToTabular(text: string): TabularDataState | null {
  try {
    const parsed = JSON.parse(text);
    let arr: unknown[] | null = null;
    let wrapperKey: string | undefined;

    if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'object' && parsed[0] !== null) {
      arr = parsed;
    } else if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object' && v[0] !== null) {
          arr = v;
          wrapperKey = k;
          break;
        }
      }
    }

    if (!arr) return null;
    const colSet = new Set<string>();
    const rows: Array<Record<string, string | number | boolean | null>> = [];

    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const rec: Record<string, string | number | boolean | null> = {};
      for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
        colSet.add(k);
        if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          rec[k] = v;
        } else {
          rec[k] = JSON.stringify(v);
        }
      }
      rows.push(rec);
    }

    return {
      columns: Array.from(colSet),
      rows,
      format: 'json-array',
      rootWrapperKey: wrapperKey,
    };
  } catch {
    return null;
  }
}
