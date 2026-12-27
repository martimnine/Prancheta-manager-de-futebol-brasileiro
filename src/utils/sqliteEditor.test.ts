import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { buildChampMan16DemoApkBytes } from '../data/champMan16Demo';
import {
  extractEditableDataFromFile,
  isSqliteBuffer,
  repackArchiveWithEdits,
} from './apkDataExtractor';
import {
  exportSqliteBytes,
  exportSqliteTableToCsv,
  listSqliteTables,
  openSqliteDatabase,
  querySqliteTable,
  shiftSeasonYearsInSqlite,
  updateSqliteCell,
} from './sqliteEditor';
import { parseCsvToTabular, parseJsonToTabular, serializeTabularToCsv } from './tabularFileEditor';

const nodeLocateFile = (file: string) => path.resolve('node_modules/sql.js/dist', file);

test('extractEditableDataFromFile finds SQLite database and JSON inside Champ Man 16 APK', async () => {
  const apkBytes = await buildChampMan16DemoApkBytes(nodeLocateFile);
  const extracted = await extractEditableDataFromFile('champ_man_16_demo.apk', apkBytes);

  assert.equal(extracted.archiveFormat, 'apk');
  assert.equal(extracted.entries.length >= 2, true);
  const dbEntry = extracted.entries.find((e) => e.kind === 'sqlite');
  const jsonEntry = extracted.entries.find((e) => e.kind === 'json');
  assert.ok(dbEntry, 'SQLite entry should be detected inside assets/');
  assert.ok(jsonEntry, 'JSON entry should be detected inside assets/');
  assert.equal(isSqliteBuffer(dbEntry.bytes), true);
});

test('sqliteEditor queries, updates, shifts 2016->2026 years, exports CSV, and repacks APK', async () => {
  const apkBytes = await buildChampMan16DemoApkBytes(nodeLocateFile);
  const extracted = await extractEditableDataFromFile('champ_man_16_demo.apk', apkBytes);
  const dbEntry = extracted.entries.find((e) => e.kind === 'sqlite')!;

  const db = await openSqliteDatabase(dbEntry.bytes, nodeLocateFile);
  const tables = listSqliteTables(db);
  assert.equal(tables.some((t) => t.name === 'players'), true);
  assert.equal(tables.some((t) => t.name === 'clubs'), true);

  // Edit player club_id and overall (e.g. transfer Gabriel Jesus to Arsenal 101 and bump overall)
  const before = querySqliteTable(db, 'players', { search: 'Gabriel Jesus' });
  assert.equal(before.rows.length, 1);
  const rowid = before.rows[0].rowid;

  updateSqliteCell(db, 'players', rowid, 'club_id', '101');
  updateSqliteCell(db, 'players', rowid, 'overall', '84');

  const after = querySqliteTable(db, 'players', { search: 'Gabriel Jesus' });
  assert.equal(after.rows[0].values.club_id, 101);
  assert.equal(after.rows[0].values.overall, 84);

  // Shift season years +10 (2015/16 -> 2025/26, 2016 -> 2026) while keeping birth_year intact
  const shiftedCount = shiftSeasonYearsInSqlite(db, 10);
  assert.equal(shiftedCount > 0, true);

  const afterShift = querySqliteTable(db, 'players', { search: 'Gabriel Jesus' });
  assert.equal(afterShift.rows[0].values.birth_year, 1997);
  assert.equal(afterShift.rows[0].values.contract_end, 2029);

  const leagues = querySqliteTable(db, 'leagues');
  assert.equal(leagues.rows[0].values.season_label, '2025/26');

  const csv = exportSqliteTableToCsv(db, 'players');
  assert.equal(csv.includes('Gabriel Jesus'), true);

  const modifiedDbBytes = exportSqliteBytes(db);
  db.close();

  // Repack into APK and re-read to verify persistence in archive
  const edits = new Map<string, Uint8Array>([[dbEntry.path, modifiedDbBytes]]);
  const repackedApk = await repackArchiveWithEdits(apkBytes, edits);
  const reExtracted = await extractEditableDataFromFile('champ_man_16_modded.apk', repackedApk);
  const reDbEntry = reExtracted.entries.find((e) => e.path === dbEntry.path)!;
  const reDb = await openSqliteDatabase(reDbEntry.bytes, nodeLocateFile);
  const rePlayer = querySqliteTable(reDb, 'players', { search: 'Gabriel Jesus' });
  assert.equal(rePlayer.rows[0].values.overall, 84);
  reDb.close();
});

test('tabularFileEditor parses and serializes CSV and JSON arrays', () => {
  const csvState = parseCsvToTabular('id,name,overall\n1,Neymar,90\n2,Messi,94');
  assert.ok(csvState);
  assert.equal(csvState.rows.length, 2);
  csvState.rows[0].overall = 87;
  const serialized = serializeTabularToCsv(csvState);
  assert.equal(serialized.includes('1,Neymar,87'), true);

  const jsonState = parseJsonToTabular(
    JSON.stringify({ competitions: [{ id: 1, name: 'Premier League', season: 2016 }] })
  );
  assert.ok(jsonState);
  assert.equal(jsonState.rootWrapperKey, 'competitions');
  assert.equal(jsonState.rows[0].season, 2016);
});
