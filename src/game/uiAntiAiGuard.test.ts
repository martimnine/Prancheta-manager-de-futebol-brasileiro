import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitizeDisplayText } from './displayText';

const COMPONENTS_DIR = fileURLToPath(new URL('../components', import.meta.url));
const SRC_ROOT = fileURLToPath(new URL('..', import.meta.url));

function collectFilesByExt(dir: string, exts: readonly string[]): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFilesByExt(fullPath, exts));
    } else if (entry.isFile() && exts.some((ext) => entry.name.endsWith(ext))) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

function collectTsxFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsxFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.tsx')) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

/**
 * Remove comentários de bloco (/* ... *\/, inclusive JSX {/* ... *\/}) preservando quebras de linha
 * para manter a numeração exata de linhas no relatório de violações.
 */
function stripBlockCommentsPreserveLines(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\r\n]/g, ' '));
}

/**
 * Remove comentário de linha `// ...` apenas quando fora de literais de string/template.
 */
function stripLineComment(line: string): string {
  let quote: '"' | "'" | '`' | null = null;
  let escaped = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && quote !== null) {
      escaped = true;
      continue;
    }
    if (quote !== null) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '/' && line[i + 1] === '/') {
      return line.slice(0, i);
    }
  }
  return line;
}

function isTypeScriptIntersectionLine(cleanLine: string): boolean {
  const trimmed = cleanLine.trim();
  if (/^(export\s+)?(type|interface)\b/.test(trimmed)) return true;
  if (/\bas\s+(?:typeof\s+)?[A-Za-z0-9_$.<>[\]]+\s*&\s*[\w{<(]/.test(trimmed)) return true;
  if (/:\s*\(?[A-Za-z0-9_$.<>[\]]+\s*&\s*[\w{<(]/.test(trimmed)) return true;
  if (/\bextends\s+[A-Za-z0-9_$.<>[\]]+\s*&\s*[\w{<(]/.test(trimmed)) return true;
  if (/\b[A-Za-z0-9_$]+\s*&\s*\{/.test(trimmed)) return true;
  return false;
}

function hasVisibleUiAmpersand(cleanLine: string): boolean {
  const trimmed = cleanLine.trim();
  if (!trimmed.includes(' & ')) return false;
  if (isTypeScriptIntersectionLine(trimmed)) return false;

  // Ignora operadores bitwise como `(num >> 16) & 255` ou `mask & 0xff`
  const withoutBitwise = trimmed.replace(/\s+&\s+(?:0x[0-9a-fA-F]+|\d+)\b/g, ' ');
  return /\s&\s/.test(withoutBitwise);
}

function scanSourceForViolations(source: string, relPath: string) {
  const noBlockComments = stripBlockCommentsPreserveLines(source);
  const lines = noBlockComments.split(/\r?\n/);

  const lucideHits: string[] = [];
  const fontMonoHits: string[] = [];
  const ampersandHits: string[] = [];

  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineNum = idx + 1;
    const rawLine = lines[idx];
    const cleanLine = stripLineComment(rawLine);

    if (
      /from\s+['"]lucide-react['"]/.test(cleanLine) ||
      /require\(\s*['"]lucide-react['"]\s*\)/.test(cleanLine)
    ) {
      lucideHits.push(`${relPath}:${lineNum}: ${rawLine.trim()}`);
    }

    if (/\bfont-mono\b/.test(cleanLine)) {
      fontMonoHits.push(`${relPath}:${lineNum}: ${rawLine.trim()}`);
    }

    if (hasVisibleUiAmpersand(cleanLine)) {
      ampersandHits.push(`${relPath}:${lineNum}: ${rawLine.trim()}`);
    }
  }

  return { lucideHits, fontMonoHits, ampersandHits };
}

test('Anti-IA UI Guard: detector pega violações reais e ignora comentários, tipos TS e bitwise', () => {
  const sample = [
    `import { X } from 'lucide-react';`,
    `const a = (num >> 16) & 255;`,
    `const b = flags & 0xff;`,
    `const c = obj as typeof obj & { extra: string };`,
    `interface Props { intent?: (Intent & { nonce: number }) | null; }`,
    `// Comentário com A & B e font-mono`,
    `{/* JSX comment com A & B */}`,
    `export function Demo() {`,
    `  return (`,
    `    <div className="font-mono text-xs">Abaixo da Média & Banco</div>`,
    `  );`,
    `}`,
  ].join('\n');

  const result = scanSourceForViolations(sample, 'sample.tsx');
  assert.equal(result.lucideHits.length, 1);
  assert.equal(result.fontMonoHits.length, 1);
  assert.equal(result.ampersandHits.length, 1);
});

test('Anti-IA UI Guard: zero imports de lucide-react em src/components/**/*.tsx', () => {
  const files = collectTsxFiles(COMPONENTS_DIR);
  assert.ok(files.length > 0, 'Deve encontrar arquivos .tsx em src/components/');

  const violations: string[] = [];
  for (const file of files) {
    const relPath = path.relative(SRC_ROOT, file).replace(/\\/g, '/');
    const source = fs.readFileSync(file, 'utf8');
    violations.push(...scanSourceForViolations(source, relPath).lucideHits);
  }

  assert.deepEqual(
    violations,
    [],
    `Imports proibidos de lucide-react encontrados (use PranchetaIcons):\n${violations.join('\n')}`
  );
});

test('Anti-IA UI Guard: zero classes font-mono em src/components/**/*.tsx', () => {
  const files = collectTsxFiles(COMPONENTS_DIR);
  assert.ok(files.length > 0, 'Deve encontrar arquivos .tsx em src/components/');

  const violations: string[] = [];
  for (const file of files) {
    const relPath = path.relative(SRC_ROOT, file).replace(/\\/g, '/');
    const source = fs.readFileSync(file, 'utf8');
    violations.push(...scanSourceForViolations(source, relPath).fontMonoHits);
  }

  assert.deepEqual(
    violations,
    [],
    `Classes proibidas font-mono encontradas (use tabular-nums ou font-display):\n${violations.join('\n')}`
  );
});

test('Anti-IA UI Guard: zero " & " em texto visível JSX em src/components/**/*.tsx', () => {
  const files = collectTsxFiles(COMPONENTS_DIR);
  assert.ok(files.length > 0, 'Deve encontrar arquivos .tsx em src/components/');

  const violations: string[] = [];
  for (const file of files) {
    const relPath = path.relative(SRC_ROOT, file).replace(/\\/g, '/');
    const source = fs.readFileSync(file, 'utf8');
    violations.push(...scanSourceForViolations(source, relPath).ampersandHits);
  }

  assert.deepEqual(
    violations,
    [],
    `Caractere " & " encontrado em texto visível JSX (substitua por " e "):\n${violations.join('\n')}`
  );
});

test('Anti-IA UI Guard: zero Source Sans 3, IBM Plex Mono ou --font-mono em src/**/*.{ts,tsx,css}', () => {
  const files = collectFilesByExt(SRC_ROOT, ['.ts', '.tsx', '.css']).filter(
    (file) => !file.endsWith('.test.ts') && !file.endsWith('.test.tsx')
  );
  const violations: string[] = [];

  for (const file of files) {
    const relPath = path.relative(SRC_ROOT, file).replace(/\\/g, '/');
    const source = stripBlockCommentsPreserveLines(fs.readFileSync(file, 'utf8'));
    const lines = source.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      const cleanLine = stripLineComment(lines[idx]);
      if (/Source Sans 3|IBM Plex Mono|--font-mono/i.test(cleanLine)) {
        violations.push(`${relPath}:${idx + 1}: ${lines[idx].trim()}`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Fontes legadas proibidas encontradas (use apenas Plus Jakarta Sans e Barlow Condensed):\n${violations.join('\n')}`
  );
});

test('Anti-IA UI Guard: zero microcopy visível em inglês ("scouting" ou "shortlist") em JSX de src/components/**/*.tsx', () => {
  const files = collectTsxFiles(COMPONENTS_DIR);
  const violations: string[] = [];

  for (const file of files) {
    const relPath = path.relative(SRC_ROOT, file).replace(/\\/g, '/');
    const source = stripBlockCommentsPreserveLines(fs.readFileSync(file, 'utf8'));
    const lines = source.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      const cleanLine = stripLineComment(lines[idx]);
      // Verifica texto visível entre tags JSX (>...<) ou atributos de texto visível (aria-label, ariaLabel, emptyTitle, title, placeholder)
      const visibleTextMatch =
        />[^<{]*\b(scouting|shortlist)\b/i.test(cleanLine) ||
        /\b(?:aria-label|ariaLabel|emptyTitle|emptyDescription|placeholder)\s*=\s*["'`][^"'`]*\b(scouting|shortlist)\b/i.test(
          cleanLine
        );
      if (visibleTextMatch) {
        violations.push(`${relPath}:${idx + 1}: ${lines[idx].trim()}`);
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Microcopy em inglês encontrado em texto visível JSX (use prospecção / olheiro / lista de observação):\n${violations.join('\n')}`
  );
});

test('Anti-IA UI Guard: sanitizeDisplayText converte "&" textual na borda preservando URLs e entidades HTML', () => {
  assert.equal(sanitizeDisplayText('Finanças & Obras'), 'Finanças e Obras');
  assert.equal(sanitizeDisplayText('A&B Clube'), 'A e B Clube');
  assert.equal(
    sanitizeDisplayText('Veja https://exemplo.com?a=1&b=2 agora'),
    'Veja https://exemplo.com?a=1&b=2 agora'
  );
  assert.equal(sanitizeDisplayText('R$ 10&nbsp;mi & bônus'), 'R$ 10&nbsp;mi e bônus');
  assert.equal(sanitizeDisplayText(null), '');
});
