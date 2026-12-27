import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';

let cachedSqlJs: Promise<SqlJsStatic> | null = null;

export function getSqlJs(locateFile?: (file: string) => string): Promise<SqlJsStatic> {
  if (!cachedSqlJs || locateFile) {
    const promise = initSqlJs(locateFile ? { locateFile } : undefined);
    if (!locateFile) cachedSqlJs = promise;
    return promise;
  }
  return cachedSqlJs;
}

export interface SqliteColumnInfo {
  cid: number;
  name: string;
  type: string;
  notnull: boolean;
  pk: boolean;
}

export interface SqliteTableSummary {
  name: string;
  rowCount: number;
  columns: SqliteColumnInfo[];
}

export interface SqliteRowRecord {
  rowid: number;
  values: Record<string, string | number | null>;
}

export interface SqliteQueryResult {
  columns: SqliteColumnInfo[];
  rows: SqliteRowRecord[];
  totalCount: number;
}

export function quoteIdent(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

export async function openSqliteDatabase(
  bytes: Uint8Array,
  locateFile?: (file: string) => string
): Promise<Database> {
  const SQL = await getSqlJs(locateFile);
  return new SQL.Database(bytes);
}

export function listSqliteTables(db: Database): SqliteTableSummary[] {
  const res = db.exec(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
  );
  if (res.length === 0) return [];

  const tables: SqliteTableSummary[] = [];
  for (const row of res[0].values) {
    const tableName = String(row[0]);
    const qTable = quoteIdent(tableName);

    const infoRes = db.exec(`PRAGMA table_info(${qTable})`);
    const columns: SqliteColumnInfo[] =
      infoRes.length > 0
        ? infoRes[0].values.map((col) => ({
            cid: Number(col[0]),
            name: String(col[1]),
            type: String(col[2] ?? ''),
            notnull: Boolean(col[3]),
            pk: Number(col[5]) > 0,
          }))
        : [];

    const countRes = db.exec(`SELECT COUNT(*) FROM ${qTable}`);
    const rowCount = countRes.length > 0 ? Number(countRes[0].values[0][0]) : 0;

    tables.push({ name: tableName, rowCount, columns });
  }
  return tables;
}

export function querySqliteTable(
  db: Database,
  tableName: string,
  options: { search?: string; limit?: number; offset?: number } = {}
): SqliteQueryResult {
  const qTable = quoteIdent(tableName);
  const infoRes = db.exec(`PRAGMA table_info(${qTable})`);
  const columns: SqliteColumnInfo[] =
    infoRes.length > 0
      ? infoRes[0].values.map((col) => ({
          cid: Number(col[0]),
          name: String(col[1]),
          type: String(col[2] ?? ''),
          notnull: Boolean(col[3]),
          pk: Number(col[5]) > 0,
        }))
      : [];

  if (columns.length === 0) {
    return { columns: [], rows: [], totalCount: 0 };
  }

  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;
  const search = (options.search ?? '').trim();

  let whereClause = '';
  const bindParams: Array<string | number> = [];

  if (search) {
    const clauses = columns.map((c) => `CAST(${quoteIdent(c.name)} AS TEXT) LIKE ?`);
    whereClause = `WHERE (${clauses.join(' OR ')})`;
    for (let i = 0; i < columns.length; i++) {
      bindParams.push(`%${search}%`);
    }
  }

  const countStmt = db.prepare(`SELECT COUNT(*) AS cnt FROM ${qTable} ${whereClause}`);
  if (bindParams.length > 0) countStmt.bind(bindParams);
  let totalCount = 0;
  if (countStmt.step()) {
    totalCount = Number(countStmt.getAsObject().cnt ?? 0);
  }
  countStmt.free();

  const colSelect = columns.map((c) => quoteIdent(c.name)).join(', ');
  const selectSql = `SELECT rowid AS __rowid__, ${colSelect} FROM ${qTable} ${whereClause} LIMIT ? OFFSET ?`;
  const stmt = db.prepare(selectSql);
  stmt.bind([...bindParams, limit, offset]);

  const rows: SqliteRowRecord[] = [];
  while (stmt.step()) {
    const obj = stmt.getAsObject() as Record<string, string | number | Uint8Array | null>;
    const rowid = Number(obj.__rowid__);
    const values: Record<string, string | number | null> = {};
    for (const col of columns) {
      const val = obj[col.name];
      if (val instanceof Uint8Array) {
        values[col.name] = `[BLOB ${val.byteLength}B]`;
      } else {
        values[col.name] = val ?? null;
      }
    }
    rows.push({ rowid, values });
  }
  stmt.free();

  return { columns, rows, totalCount };
}

export function updateSqliteCell(
  db: Database,
  tableName: string,
  rowid: number,
  columnName: string,
  rawValue: string
): void {
  const qTable = quoteIdent(tableName);
  const qCol = quoteIdent(columnName);

  const infoRes = db.exec(`PRAGMA table_info(${qTable})`);
  const colMeta = infoRes[0]?.values.find((c) => String(c[1]) === columnName);
  const colType = String(colMeta?.[2] ?? '').toUpperCase();

  let parsedValue: string | number | null = rawValue;
  if (rawValue === '' && !colMeta?.[3]) {
    parsedValue = null;
  } else if (
    (colType.includes('INT') || colType.includes('REAL') || colType.includes('NUM')) &&
    rawValue.trim() !== '' &&
    !Number.isNaN(Number(rawValue))
  ) {
    parsedValue = Number(rawValue);
  }

  const stmt = db.prepare(`UPDATE ${qTable} SET ${qCol} = ? WHERE rowid = ?`);
  stmt.bind([parsedValue, rowid]);
  stmt.step();
  stmt.free();
}

export function insertSqliteRow(
  db: Database,
  tableName: string,
  values: Record<string, string | number | null>
): void {
  const qTable = quoteIdent(tableName);
  const keys = Object.keys(values).filter((k) => values[k] !== undefined);
  if (keys.length === 0) return;
  const colsSql = keys.map(quoteIdent).join(', ');
  const placeholders = keys.map(() => '?').join(', ');
  const stmt = db.prepare(`INSERT INTO ${qTable} (${colsSql}) VALUES (${placeholders})`);
  stmt.bind(keys.map((k) => values[k]));
  stmt.step();
  stmt.free();
}

export function deleteSqliteRow(db: Database, tableName: string, rowid: number): void {
  const qTable = quoteIdent(tableName);
  const stmt = db.prepare(`DELETE FROM ${qTable} WHERE rowid = ?`);
  stmt.bind([rowid]);
  stmt.step();
  stmt.free();
}

const SEASON_OR_CONTRACT_COL_REGEX = /^(?!.*(?:birth|dob|nasc|founded)).*(year|season|temporada|ano|contract|start|end)/i;

export function shiftSeasonYearsInSqlite(db: Database, delta = 10): number {
  const tables = listSqliteTables(db);
  let updatedCells = 0;

  for (const table of tables) {
    const qTable = quoteIdent(table.name);
    const targetCols = table.columns.filter((c) => SEASON_OR_CONTRACT_COL_REGEX.test(c.name));
    if (targetCols.length === 0) continue;

    const query = querySqliteTable(db, table.name, { limit: 10000, offset: 0 });
    for (const row of query.rows) {
      for (const col of targetCols) {
        const val = row.values[col.name];
        if (typeof val === 'number' && val >= 1970 && val <= 2030) {
          const next = val + delta;
          const stmt = db.prepare(`UPDATE ${qTable} SET ${quoteIdent(col.name)} = ? WHERE rowid = ?`);
          stmt.bind([next, row.rowid]);
          stmt.step();
          stmt.free();
          updatedCells++;
        } else if (typeof val === 'string') {
          let changed = false;
          const replaced = val.replace(/\b(201[0-9]|202[0-5])\b/g, (match) => {
            changed = true;
            return String(Number(match) + delta);
          });
          // Handle "2015/16" -> "2025/26"
          const replacedSlash = replaced.replace(
            /\b(20\d{2})\/(1[0-9]|2[0-5])\b/g,
            (_m, y1, y2) => {
              changed = true;
              const ny1 = Number(y1);
              const ny2 = Number(y2) + delta;
              return `${ny1}/${String(ny2).padStart(2, '0')}`;
            }
          );
          if (changed && replacedSlash !== val) {
            const stmt = db.prepare(`UPDATE ${qTable} SET ${quoteIdent(col.name)} = ? WHERE rowid = ?`);
            stmt.bind([replacedSlash, row.rowid]);
            stmt.step();
            stmt.free();
            updatedCells++;
          }
        }
      }
    }
  }

  return updatedCells;
}

export function exportSqliteTableToCsv(db: Database, tableName: string): string {
  const result = querySqliteTable(db, tableName, { limit: 50000, offset: 0 });
  if (result.columns.length === 0) return '';

  const escapeCsv = (val: string | number | null): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = result.columns.map((c) => escapeCsv(c.name)).join(',');
  const lines = result.rows.map((row) =>
    result.columns.map((c) => escapeCsv(row.values[c.name])).join(',')
  );
  return [header, ...lines].join('\n');
}

export function exportSqliteBytes(db: Database): Uint8Array {
  return db.export();
}
