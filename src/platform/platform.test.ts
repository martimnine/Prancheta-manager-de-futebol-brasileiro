import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDismissLabel,
  pickTopOverlay,
  previousWizardPhase,
  resolveBackAction,
  type BackContext,
} from './backNavigation';
import {
  describeExportResult,
  EXPORT_CHUNK_SIZE,
  exportJsonFile,
  sanitizeFileName,
  splitIntoChunks,
  type NativeExportAdapter,
} from './exportFile';
import { attachNativeListener } from './nativeApp';

function fakeNative(overrides: Partial<NativeExportAdapter> = {}) {
  const calls = { content: '', writes: 0, shared: '' };
  const adapter: NativeExportAdapter = {
    clearPrevious: async () => {
      throw new Error('pasta inexistente');
    },
    write: async (path, data) => {
      calls.content = data;
      calls.writes += 1;
      return `file:///cache/${path}`;
    },
    append: async (_path, data) => {
      calls.content += data;
      calls.writes += 1;
    },
    share: async (uri) => {
      calls.shared = uri;
    },
    ...overrides,
  };
  return { calls, env: { native: adapter, download: () => assert.fail('não deve usar download web') } };
}

test('exportação web baixa o arquivo com nome seguro', async () => {
  const downloads: string[] = [];
  const result = await exportJsonFile('../São Paulo.json', '{}', {
    native: null,
    download: (name, content) => downloads.push(`${name}:${content}`),
  });
  assert.equal(result.status, 'downloaded');
  assert.deepEqual(downloads, ['Sao-Paulo.json:{}']);
  assert.equal(sanitizeFileName('...'), 'prancheta.json');
});

test('exportação nativa grava em blocos e compartilha o arquivo', async () => {
  const { calls, env } = fakeNative();
  const content = 'a'.repeat(EXPORT_CHUNK_SIZE * 2 + 10);
  const result = await exportJsonFile('save.json', () => content, env);
  assert.equal(result.status, 'shared');
  assert.equal(calls.writes, 3);
  assert.equal(calls.content, content);
  assert.equal(calls.shared, 'file:///cache/exportacoes/save.json');
  assert.deepEqual(splitIntoChunks('ab😀c', 3), ['ab', '😀c']);
});

test('exportação distingue cancelamento de falha', async () => {
  const cancelled = await exportJsonFile('a.json', '{}', fakeNative({ share: async () => { throw new Error('Share canceled'); } }).env);
  assert.equal(cancelled.status, 'cancelled');
  const failed = await exportJsonFile('a.json', '{}', fakeNative({ write: async () => { throw new Error('disco cheio'); } }).env);
  assert.equal(failed.status, 'error');
  assert.match(describeExportResult(failed), /Não foi possível exportar/);
});

test('Voltar segue a ordem modal, histórico, pausa e saída', () => {
  const base: BackContext = { phase: 'playing', hasOverlay: false, busy: false, canGoBack: true, liveMatch: false };
  assert.equal(resolveBackAction(base), 'previous-screen');
  assert.equal(resolveBackAction({ ...base, hasOverlay: true }), 'close-overlay');
  assert.equal(resolveBackAction({ ...base, busy: true, hasOverlay: true }), 'ignore');
  assert.equal(resolveBackAction({ ...base, canGoBack: false }), 'pause');
  assert.equal(resolveBackAction({ ...base, liveMatch: true }), 'pause');
  assert.equal(resolveBackAction({ ...base, phase: 'title' }), 'exit-app');
  assert.equal(resolveBackAction({ ...base, phase: 'title', hasOverlay: true }), 'close-overlay');
  assert.equal(resolveBackAction({ ...base, phase: 'new_game_club' }), 'wizard-back');
  assert.equal(previousWizardPhase('new_game_club'), 'new_game_league');
  assert.equal(previousWizardPhase('new_game_career_type'), 'title');
});

test('Voltar escolhe o modal do topo e só aciona controles de saída', () => {
  assert.equal(pickTopOverlay([]), null);
  assert.equal(
    pickTopOverlay([
      { node: 'cerimonia', zIndex: 70, order: 0 },
      { node: 'a', zIndex: 50, order: 1 },
    ]),
    'cerimonia'
  );
  assert.equal(pickTopOverlay([{ node: 'a', zIndex: 50, order: 0 }, { node: 'b', zIndex: 50, order: 1 }]), 'b');
  assert.equal(isDismissLabel('Fechar mensagem', ''), true);
  assert.equal(isDismissLabel(null, ' Cancelar '), true);
  assert.equal(isDismissLabel(null, 'Fechar Empréstimo c/ Opção'), false);
});

test('ouvinte nativo removido antes do registro é descartado', async () => {
  let removed = 0;
  const detach = attachNativeListener(async () => ({ remove: async () => { removed += 1; } }));
  detach();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(removed, 1);
});
