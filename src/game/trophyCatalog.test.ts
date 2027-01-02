import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PLAYABLE_TROPHY_IDS,
  TROPHY_CATALOG,
  resolveTrophyCatalogEntry,
} from './trophyCatalog';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

test('catálogo de taças cobre as competições jogáveis e aponta GLBs existentes', () => {
  assert.ok(PLAYABLE_TROPHY_IDS.length >= 48, 'deve haver uma taça por competição existente');
  const ids = new Set<string>();
  for (const item of TROPHY_CATALOG) {
    assert.equal(ids.has(item.id), false, `id duplicado: ${item.id}`);
    ids.add(item.id);
    const filePath = path.join(ROOT, 'public', item.modelUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(filePath), true, `GLB ausente: ${item.modelUrl}`);
    assert.ok(fs.statSync(filePath).size > 1000, `GLB vazio: ${item.modelUrl}`);
  }
});

test('resolvedor mapeia nomes reais do jogo sem inventar ligas', () => {
  assert.equal(
    resolveTrophyCatalogEntry({ competition: 'Brasileirão Série A 2027' }).id,
    'serie-a',
  );
  assert.equal(
    resolveTrophyCatalogEntry({ competition: 'Liga Nacional Série B 2026' }).id,
    'serie-b',
  );
  assert.equal(
    resolveTrophyCatalogEntry({ competition: 'Copa do Brasil 2027', shortName: 'Copa Nacional' }).id,
    'copa-do-brasil',
  );
  assert.equal(
    resolveTrophyCatalogEntry({ competition: 'Copa Sul-Americana 2027' }).id,
    'copa-sul-americana',
  );
  assert.equal(
    resolveTrophyCatalogEntry({ shortName: 'Copa Sul', type: 'continental' }).id,
    'copa-sul-americana',
  );
  assert.equal(
    resolveTrophyCatalogEntry({ shortName: 'Copa Sul', type: 'state' }).id,
    'copa-sul-brasileira',
  );
  assert.equal(
    resolveTrophyCatalogEntry({ competition: 'Copa Sul-Brasileira 2027' }).id,
    'copa-sul-brasileira',
  );
  assert.equal(
    resolveTrophyCatalogEntry({ competition: 'Liga Sul-Americana CONMEBOL 2027' }).id,
    'liga-conmebol',
  );
  assert.equal(
    resolveTrophyCatalogEntry({ competition: 'Campeonato Paulista 2027 · Chave A' }).id,
    'paulista',
  );
  assert.equal(resolveTrophyCatalogEntry({ competition: 'Copa do Mundo 2030' }).id, 'copa-do-mundo');
  assert.equal(resolveTrophyCatalogEntry({ competition: 'Premier League 2027' }).id, 'premier-league');
  assert.equal(
    resolveTrophyCatalogEntry({ competition: 'Serie A Italiana 2027' }).id,
    'serie-a-italiana',
  );
  assert.equal(
    resolveTrophyCatalogEntry({ competition: 'Competição desconhecida', type: 'cup' }).id,
    'generico-copa',
  );
});
