import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  Database,
  Download,
  FileCode2,
  FileSpreadsheet,
  FolderArchive,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Database as SqliteDatabase } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { buildChampMan16DemoApkBytes } from '../data/champMan16Demo';
import {
  type ArchiveDataEntry,
  type ExtractedGameDataPackage,
  extractEditableDataFromFile,
  repackArchiveWithEdits,
} from '../utils/apkDataExtractor';
import {
  deleteSqliteRow,
  exportSqliteBytes,
  exportSqliteTableToCsv,
  insertSqliteRow,
  listSqliteTables,
  openSqliteDatabase,
  querySqliteTable,
  shiftSeasonYearsInSqlite,
  type SqliteQueryResult,
  type SqliteTableSummary,
  updateSqliteCell,
} from '../utils/sqliteEditor';
import {
  parseCsvToTabular,
  parseJsonToTabular,
  serializeTabularToCsv,
  type TabularDataState,
} from '../utils/tabularFileEditor';

const browserLocateFile = () => sqlWasmUrl;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SquadDataEditor() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const csvImportRef = useRef<HTMLInputElement | null>(null);

  const [pkg, setPkg] = useState<ExtractedGameDataPackage | null>(null);
  const [selectedEntryPath, setSelectedEntryPath] = useState<string | null>(null);
  const [editedFiles, setEditedFiles] = useState<Map<string, Uint8Array>>(() => new Map());

  // SQLite state
  const [sqliteDb, setSqliteDb] = useState<SqliteDatabase | null>(null);
  const [tables, setTables] = useState<SqliteTableSummary[]>([]);
  const [activeTable, setActiveTable] = useState<string>('');
  const [queryResult, setQueryResult] = useState<SqliteQueryResult>({
    columns: [],
    rows: [],
    totalCount: 0,
  });

  // Tabular CSV/JSON state
  const [tabularState, setTabularState] = useState<TabularDataState | null>(null);
  const [rawTextPreview, setRawTextPreview] = useState<string>('');

  // UI controls
  const [search, setSearch] = useState('');
  const [pageOffset, setPageOffset] = useState(0);
  const [editingCell, setEditingCell] = useState<{
    rowid: number;
    col: string;
    value: string;
  } | null>(null);
  const [showAddRow, setShowAddRow] = useState(false);
  const [newRowValues, setNewRowValues] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const pageSize = 25;

  const activeEntry: ArchiveDataEntry | null = useMemo(() => {
    if (!pkg || !selectedEntryPath) return null;
    return pkg.entries.find((e) => e.path === selectedEntryPath) ?? null;
  }, [pkg, selectedEntryPath]);

  const loadEntryIntoEditor = async (
    entry: ArchiveDataEntry,
    overrides: Map<string, Uint8Array>
  ) => {
    setErrorMessage(null);
    setEditingCell(null);
    setShowAddRow(false);
    setSearch('');
    setPageOffset(0);

    const bytes = overrides.get(entry.path) ?? entry.bytes;

    if (sqliteDb) {
      sqliteDb.close();
      setSqliteDb(null);
    }
    setTables([]);
    setActiveTable('');
    setTabularState(null);
    setRawTextPreview('');

    if (entry.kind === 'sqlite') {
      const db = await openSqliteDatabase(bytes, browserLocateFile);
      const foundTables = listSqliteTables(db);
      setSqliteDb(db);
      setTables(foundTables);
      const preferred =
        foundTables.find((t) => /player|jogador|squad|elenco/i.test(t.name))?.name ??
        foundTables[0]?.name ??
        '';
      setActiveTable(preferred);
      if (preferred) {
        setQueryResult(querySqliteTable(db, preferred, { limit: pageSize, offset: 0 }));
      }
      return;
    }

    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    if (entry.kind === 'csv') {
      const tab = parseCsvToTabular(decoded);
      if (tab) {
        setTabularState(tab);
        return;
      }
    }
    if (entry.kind === 'json') {
      const tab = parseJsonToTabular(decoded);
      if (tab) {
        setTabularState(tab);
        return;
      }
    }
    setRawTextPreview(decoded);
  };

  const loadPackage = async (name: string, buffer: ArrayBuffer | Uint8Array) => {
    setIsLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const extracted = await extractEditableDataFromFile(name, buffer);
      const emptyEdits = new Map<string, Uint8Array>();
      setPkg(extracted);
      setEditedFiles(emptyEdits);

      const firstEditable =
        extracted.entries.find((e) => e.kind === 'sqlite') ??
        extracted.entries.find((e) => e.kind === 'json' || e.kind === 'csv') ??
        extracted.entries[0] ??
        null;

      if (firstEditable) {
        setSelectedEntryPath(firstEditable.path);
        await loadEntryIntoEditor(firstEditable, emptyEdits);
      } else {
        setSelectedEntryPath(null);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Não foi possível abrir o arquivo: ${err.message}`
          : 'Falha ao extrair dados do arquivo.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadChampManDemo = async () => {
    setIsLoading(true);
    try {
      const demoBytes = await buildChampMan16DemoApkBytes(browserLocateFile);
      await loadPackage('Champ_Man_16_Demo_2015_16.apk', demoBytes);
      setStatusMessage(
        'Base demonstrativa do Champ Man 16 (temporada 2015/16) carregada. Edite jogadores, clubes ou avance para 2026.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void handleLoadChampManDemo();
    return () => {
      if (sqliteDb) sqliteDb.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sqliteDb || !activeTable) return;
    setQueryResult(
      querySqliteTable(sqliteDb, activeTable, {
        search,
        limit: pageSize,
        offset: pageOffset,
      })
    );
  }, [sqliteDb, activeTable, search, pageOffset]);

  const commitSqliteEditToArchive = (db: SqliteDatabase) => {
    if (!activeEntry) return;
    const exported = exportSqliteBytes(db);
    setEditedFiles((prev) => {
      const next = new Map(prev);
      next.set(activeEntry.path, exported);
      return next;
    });
    setTables(listSqliteTables(db));
    setQueryResult(
      querySqliteTable(db, activeTable, {
        search,
        limit: pageSize,
        offset: pageOffset,
      })
    );
  };

  const handleSaveCell = () => {
    if (!editingCell) return;
    if (sqliteDb && activeTable) {
      updateSqliteCell(sqliteDb, activeTable, editingCell.rowid, editingCell.col, editingCell.value);
      commitSqliteEditToArchive(sqliteDb);
      setStatusMessage(`Campo "${editingCell.col}" atualizado na tabela ${activeTable}.`);
      setEditingCell(null);
      return;
    }

    if (tabularState && activeEntry) {
      const nextRows = tabularState.rows.map((row, idx) => {
        if (idx !== editingCell.rowid) return row;
        const oldVal = row[editingCell.col];
        const nextVal =
          typeof oldVal === 'number' && !Number.isNaN(Number(editingCell.value))
            ? Number(editingCell.value)
            : editingCell.value;
        return { ...row, [editingCell.col]: nextVal };
      });
      const nextState: TabularDataState = { ...tabularState, rows: nextRows };
      setTabularState(nextState);

      const serialized =
        nextState.format === 'csv'
          ? serializeTabularToCsv(nextState)
          : JSON.stringify(
              nextState.rootWrapperKey
                ? { [nextState.rootWrapperKey]: nextState.rows }
                : nextState.rows,
              null,
              2
            );
      setEditedFiles((prev) => {
        const next = new Map(prev);
        next.set(activeEntry.path, new TextEncoder().encode(serialized));
        return next;
      });
      setStatusMessage(`Linha ${editingCell.rowid + 1} atualizada em ${activeEntry.name}.`);
      setEditingCell(null);
    }
  };

  const handleDeleteRow = (rowid: number) => {
    if (!sqliteDb || !activeTable) return;
    deleteSqliteRow(sqliteDb, activeTable, rowid);
    commitSqliteEditToArchive(sqliteDb);
    setStatusMessage(`Registro removido da tabela ${activeTable}.`);
  };

  const handleAddRowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sqliteDb || !activeTable) return;
    const payload: Record<string, string | number | null> = {};
    for (const col of queryResult.columns) {
      const raw = (newRowValues[col.name] ?? '').trim();
      if (col.pk && raw === '') continue;
      if (raw === '') {
        payload[col.name] = col.notnull ? '' : null;
      } else if (
        (col.type.toUpperCase().includes('INT') || col.type.toUpperCase().includes('NUM')) &&
        !Number.isNaN(Number(raw))
      ) {
        payload[col.name] = Number(raw);
      } else {
        payload[col.name] = raw;
      }
    }
    insertSqliteRow(sqliteDb, activeTable, payload);
    commitSqliteEditToArchive(sqliteDb);
    setShowAddRow(false);
    setNewRowValues({});
    setStatusMessage(`Novo registro inserido na tabela ${activeTable}.`);
  };

  const handleShiftSeason2026 = () => {
    if (sqliteDb) {
      const changed = shiftSeasonYearsInSqlite(sqliteDb, 10);
      commitSqliteEditToArchive(sqliteDb);
      setStatusMessage(
        changed > 0
          ? `Temporada atualizada (+10 anos: 2016 → 2026) em ${changed} campos do banco SQLite.`
          : 'Nenhum campo de ano/temporada elegível encontrado para avanço automático.'
      );
      return;
    }

    if (tabularState && activeEntry) {
      let changed = 0;
      const nextRows = tabularState.rows.map((row) => {
        const copy = { ...row };
        for (const col of tabularState.columns) {
          if (/(year|season|temporada|ano|contract)/i.test(col)) {
            const val = copy[col];
            if (typeof val === 'number' && val >= 2010 && val <= 2025) {
              copy[col] = val + 10;
              changed++;
            }
          }
        }
        return copy;
      });
      const nextState = { ...tabularState, rows: nextRows };
      setTabularState(nextState);
      const serialized =
        nextState.format === 'csv'
          ? serializeTabularToCsv(nextState)
          : JSON.stringify(
              nextState.rootWrapperKey
                ? { [nextState.rootWrapperKey]: nextState.rows }
                : nextState.rows,
              null,
              2
            );
      setEditedFiles((prev) => {
        const next = new Map(prev);
        next.set(activeEntry.path, new TextEncoder().encode(serialized));
        return next;
      });
      setStatusMessage(`Temporada atualizada em ${changed} células de ${activeEntry.name}.`);
    }
  };

  const handleExportTableCsv = () => {
    if (!sqliteDb || !activeTable) return;
    const csv = exportSqliteTableToCsv(sqliteDb, activeTable);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTable}_elencos.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsvIntoTable = async (file: File) => {
    if (!sqliteDb || !activeTable) return;
    const text = await file.text();
    const parsed = parseCsvToTabular(text);
    if (!parsed || parsed.rows.length === 0) {
      setErrorMessage('O CSV enviado está vazio ou sem cabeçalho válido.');
      return;
    }
    const qTable = `"${activeTable.replace(/"/g, '""')}"`;
    sqliteDb.run(`DELETE FROM ${qTable}`);
    for (const row of parsed.rows) {
      insertSqliteRow(sqliteDb, activeTable, row as Record<string, string | number | null>);
    }
    commitSqliteEditToArchive(sqliteDb);
    setStatusMessage(`${parsed.rows.length} linhas importadas do CSV para a tabela ${activeTable}.`);
  };

  const handleDownloadPatchedOutput = async () => {
    if (!pkg) return;
    setIsExporting(true);
    try {
      if (pkg.archiveBytes && pkg.archiveFormat !== 'single-db' && pkg.archiveFormat !== 'single-text') {
        const repacked = await repackArchiveWithEdits(pkg.archiveBytes, editedFiles);
        const copy = new Uint8Array(repacked);
        const blob = new Blob([copy], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const base = pkg.archiveName.replace(/\.(apk|obb|zip)$/i, '');
        const ext = pkg.archiveFormat === 'obb' ? 'obb' : pkg.archiveFormat === 'zip' ? 'zip' : 'apk';
        a.download = `${base}_2026_modificado.${ext}`;
        a.click();
        URL.revokeObjectURL(url);
        setStatusMessage(
          ext === 'apk'
            ? 'APK modificado baixado! Lembre-se de re-assiná-lo com uber-apk-signer ou MT Manager antes de instalar no Android.'
            : `Pacote .${ext} modificado baixado com sucesso.`
        );
      } else if (activeEntry) {
        const bytes = editedFiles.get(activeEntry.path) ?? activeEntry.bytes;
        const copy = new Uint8Array(bytes);
        const blob = new Blob([copy], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `2026_${activeEntry.name}`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveRawText = () => {
    if (!activeEntry) return;
    setEditedFiles((prev) => {
      const next = new Map(prev);
      next.set(activeEntry.path, new TextEncoder().encode(rawTextPreview));
      return next;
    });
    setStatusMessage(`Alterações em ${activeEntry.name} salvas para exportação.`);
  };

  const filteredTabularRows = useMemo(() => {
    if (!tabularState) return [];
    const q = search.trim().toLowerCase();
    return tabularState.rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) =>
        !q ? true : Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q))
      );
  }, [tabularState, search]);

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
      <aside
        aria-label="Arquivos e banco de dados do jogo"
        className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-[300px] lg:border-b-0 lg:border-r"
      >
        <div className="space-y-5 p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Abrir APK, OBB ou Banco (.db)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Para jogos como <strong>Champ Man 16</strong>, envie o <span className="font-mono">.apk</span>, o arquivo <span className="font-mono">.obb</span> (<span className="font-mono">Android/obb/</span>) ou o banco <span className="font-mono">.db</span>/<span className="font-mono">.json</span>/<span className="font-mono">.csv</span>.
            </p>

            <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center">
              <input
                ref={fileInputRef}
                type="file"
                accept=".apk,.obb,.zip,.db,.sqlite,.sqlite3,.json,.csv,.xml"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void file.arrayBuffer().then((buf) => loadPackage(file.name, buf));
                  }
                  e.currentTarget.value = '';
                }}
              />
              <FolderArchive className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
              <p className="mt-1.5 text-xs font-medium text-slate-700">
                Selecione o pacote ou banco do jogo
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isLoading ? 'Lendo arquivos...' : 'Selecionar APK / OBB / DB'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleLoadChampManDemo()}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Carregar Demo Champ Man 16</span>
            </button>
          </div>

          {pkg && (
            <div className="border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between text-xs">
                <h2 className="font-semibold text-slate-900">Arquivos de Dados</h2>
                <span className="font-mono tabular-nums text-slate-500">
                  {pkg.entries.length} encontrados
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500" title={pkg.archiveName}>
                {pkg.archiveName}
              </p>

              <div className="mt-3 max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
                {pkg.entries.length === 0 ? (
                  <p className="text-xs leading-relaxed text-slate-600">
                    Nenhum SQLite, JSON ou CSV encontrado dentro deste APK. No Champ Man 16, os dados costumam ficar no arquivo <span className="font-mono">.obb</span> em <span className="font-mono">Android/obb/com.squareenix.champman16/</span> — envie o <span className="font-mono">.obb</span> aqui!
                  </p>
                ) : (
                  pkg.entries.map((entry) => {
                    const active = entry.path === selectedEntryPath;
                    const dirty = editedFiles.has(entry.path);
                    return (
                      <button
                        key={entry.path}
                        type="button"
                        onClick={() => {
                          setSelectedEntryPath(entry.path);
                          void loadEntryIntoEditor(entry, editedFiles);
                        }}
                        className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                          active
                            ? 'border-blue-700 bg-blue-50/60'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-slate-900">
                            {entry.name}
                          </span>
                          <span className="font-mono text-[11px] uppercase text-slate-500 shrink-0">
                            {entry.kind}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between font-mono text-[11px] text-slate-500">
                          <span className="truncate">{entry.path}</span>
                          <span className="ml-2 shrink-0 tabular-nums">
                            {dirty ? 'Editado · ' : ''}
                            {formatBytes(entry.sizeBytes)}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            <button
              type="button"
              disabled={!pkg || isExporting}
              onClick={() => void handleDownloadPatchedOutput()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isExporting
                  ? 'Empacotando...'
                  : pkg?.archiveFormat === 'apk'
                    ? `Baixar APK Modificado (${editedFiles.size})`
                    : pkg?.archiveFormat === 'obb'
                      ? `Baixar OBB Modificado (${editedFiles.size})`
                      : 'Baixar Arquivo Editado'}
              </span>
            </button>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Ao modificar um <span className="font-mono">.apk</span>, é necessário assiná-lo antes de instalar no Android (ex.: <span className="font-mono">uber-apk-signer</span> no PC ou <strong>MT Manager</strong> no celular).
            </p>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
        {errorMessage && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
            {errorMessage}
          </div>
        )}

        {statusMessage && (
          <div role="status" className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-800">
            {statusMessage}
          </div>
        )}

        {activeEntry && activeEntry.kind === 'sqlite' && sqliteDb ? (
          <section aria-labelledby="sqlite-editor-heading" className="space-y-4">
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 xl:flex-row xl:items-end xl:justify-between">
              <div className="min-w-0">
                <h1 id="sqlite-editor-heading" className="text-xl font-bold tracking-tight text-slate-900">
                  Editor de Elencos &amp; Banco SQLite — {activeEntry.name}
                </h1>
                <p className="mt-1 text-xs text-slate-600">
                  Edite jogadores, clubes, transferências, overall e avance o ano da temporada (2016 → 2026) diretamente nas tabelas do jogo.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleShiftSeason2026}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Atualizar Temporada (2016 → 2026)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAddRow((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Novo Registro</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="tablist"
                aria-label="Tabelas SQLite"
                className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
              >
                {tables.map((t) => {
                  const active = t.name === activeTable;
                  return (
                    <button
                      key={t.name}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setActiveTable(t.name);
                        setPageOffset(0);
                        setEditingCell(null);
                        setShowAddRow(false);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Database className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {t.name} ({t.rowCount})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPageOffset(0);
                    }}
                    aria-label="Buscar na tabela"
                    placeholder="Buscar jogador, clube..."
                    className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleExportTableCsv}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Exportar CSV</span>
                </button>

                <input
                  ref={csvImportRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportCsvIntoTable(f);
                    e.currentTarget.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => csvImportRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Importar CSV</span>
                </button>
              </div>
            </div>

            {showAddRow && (
              <form
                onSubmit={handleAddRowSubmit}
                className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="text-xs font-semibold text-slate-900">
                  Adicionar linha em <span className="font-mono">{activeTable}</span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {queryResult.columns.map((col) => (
                    <div key={col.name}>
                      <label
                        htmlFor={`new-col-${col.name}`}
                        className="block font-mono text-[11px] font-medium text-slate-600"
                      >
                        {col.name} {col.pk ? '(auto)' : ''}
                      </label>
                      <input
                        id={`new-col-${col.name}`}
                        type="text"
                        value={newRowValues[col.name] ?? ''}
                        onChange={(e) =>
                          setNewRowValues((prev) => ({ ...prev, [col.name]: e.target.value }))
                        }
                        placeholder={col.type || 'TEXT'}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    Salvar registro
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddRow(false)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600">
                    <tr>
                      {queryResult.columns.map((col) => (
                        <th key={col.name} className="px-3 py-2.5 font-semibold whitespace-nowrap">
                          {col.name}
                        </th>
                      ))}
                      <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {queryResult.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={queryResult.columns.length + 1}
                          className="px-4 py-8 text-center text-xs text-slate-500"
                        >
                          Nenhum registro encontrado para essa busca.
                        </td>
                      </tr>
                    ) : (
                      queryResult.rows.map((row) => (
                        <tr key={row.rowid} className="hover:bg-slate-50/80">
                          {queryResult.columns.map((col) => {
                            const val = row.values[col.name];
                            const isEditing =
                              editingCell?.rowid === row.rowid && editingCell?.col === col.name;

                            return (
                              <td
                                key={col.name}
                                className="px-3 py-2 font-mono text-xs text-slate-800 whitespace-nowrap"
                              >
                                {isEditing ? (
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="text"
                                      autoFocus
                                      aria-label={`Editar ${col.name}`}
                                      value={editingCell.value}
                                      onChange={(e) =>
                                        setEditingCell({ ...editingCell, value: e.target.value })
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveCell();
                                        if (e.key === 'Escape') setEditingCell(null);
                                      }}
                                      className="w-32 rounded border border-blue-600 bg-white px-1.5 py-0.5 font-mono text-xs text-slate-900 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={handleSaveCell}
                                      className="rounded bg-blue-700 px-2 py-0.5 font-sans text-[11px] font-semibold text-white hover:bg-blue-800"
                                    >
                                      OK
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    title="Clique para editar este valor"
                                    onClick={() =>
                                      setEditingCell({
                                        rowid: row.rowid,
                                        col: col.name,
                                        value: val === null ? '' : String(val),
                                      })
                                    }
                                    className="rounded px-1 py-0.5 text-left hover:bg-blue-50 hover:text-blue-800"
                                  >
                                    {val === null ? (
                                      <span className="text-slate-400">NULL</span>
                                    ) : (
                                      String(val)
                                    )}
                                  </button>
                                )}
                              </td>
                            );
                          })}
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <button
                              type="button"
                              aria-label={`Excluir linha ${row.rowid}`}
                              onClick={() => handleDeleteRow(row.rowid)}
                              className="inline-flex items-center rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {queryResult.totalCount > pageSize && (
                <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 tabular-nums">
                  <span>
                    Mostrando {pageOffset + 1}–{Math.min(pageOffset + pageSize, queryResult.totalCount)} de{' '}
                    {queryResult.totalCount} registros
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={pageOffset === 0}
                      onClick={() => setPageOffset((p) => Math.max(0, p - pageSize))}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={pageOffset + pageSize >= queryResult.totalCount}
                      onClick={() => setPageOffset((p) => p + pageSize)}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40"
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : activeEntry && tabularState ? (
          <section aria-labelledby="tabular-editor-heading" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h1 id="tabular-editor-heading" className="text-xl font-bold text-slate-900">
                  Editor Tabular ({tabularState.format === 'csv' ? 'CSV' : 'JSON'}) — {activeEntry.name}
                </h1>
                <p className="mt-1 text-xs text-slate-600">
                  Clique em qualquer célula para atualizar nomes, temporadas ou valores.
                </p>
              </div>
              <button
                type="button"
                onClick={handleShiftSeason2026}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Atualizar Temporada (2016 → 2026)</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600">
                  <tr>
                    {tabularState.columns.map((c) => (
                      <th key={c} className="px-3 py-2.5 font-semibold whitespace-nowrap">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {filteredTabularRows.slice(0, 50).map(({ row, idx }) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      {tabularState.columns.map((col) => {
                        const isEditing = editingCell?.rowid === idx && editingCell?.col === col;
                        return (
                          <td key={col} className="px-3 py-2 whitespace-nowrap">
                            {isEditing ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingCell.value}
                                  onChange={(e) =>
                                    setEditingCell({ ...editingCell, value: e.target.value })
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveCell();
                                    if (e.key === 'Escape') setEditingCell(null);
                                  }}
                                  className="w-32 rounded border border-blue-600 bg-white px-1.5 py-0.5 text-xs text-slate-900"
                                />
                                <button
                                  type="button"
                                  onClick={handleSaveCell}
                                  className="rounded bg-blue-700 px-2 py-0.5 font-sans text-[11px] font-semibold text-white"
                                >
                                  OK
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingCell({
                                    rowid: idx,
                                    col,
                                    value: String(row[col] ?? ''),
                                  })
                                }
                                className="rounded px-1 py-0.5 text-left hover:bg-blue-50 hover:text-blue-800"
                              >
                                {String(row[col] ?? '')}
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : activeEntry ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">{activeEntry.name}</h1>
                <p className="mt-1 font-mono text-xs text-slate-500">
                  {activeEntry.path} · {formatBytes(activeEntry.sizeBytes)}
                </p>
              </div>
              {activeEntry.kind !== 'binary-asset' && (
                <button
                  type="button"
                  onClick={handleSaveRawText}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salvar alterações no arquivo</span>
                </button>
              )}
            </div>

            {activeEntry.kind === 'binary-asset' ? (
              <div className="rounded-lg border border-slate-200 bg-white p-6 text-xs leading-relaxed text-slate-700">
                <p className="font-semibold text-slate-900">
                  Arquivo binário proprietário ({activeEntry.name})
                </p>
                <p className="mt-1.5">
                  Este arquivo dentro de <span className="font-mono">assets/</span> não está no formato SQLite, JSON ou CSV aberto. Se o jogo armazena os elencos fora do APK, verifique a pasta <span className="font-mono">Android/obb/</span> do aparelho e envie o arquivo <span className="font-mono">.obb</span> aqui para inspecionar seu conteúdo.
                </p>
              </div>
            ) : (
              <textarea
                rows={18}
                value={rawTextPreview}
                onChange={(e) => setRawTextPreview(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-xs text-slate-100 focus:border-blue-600 focus:outline-none"
              />
            )}
          </section>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Nenhum arquivo editável selecionado
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Envie um <span className="font-mono">.apk</span>, <span className="font-mono">.obb</span> ou <span className="font-mono">.db</span> na barra lateral, ou carregue a base demo do Champ Man 16.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
