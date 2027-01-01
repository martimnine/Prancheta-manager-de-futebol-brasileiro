import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.resolve(process.argv[2] ?? path.join(root, 'dist'));
const markerPath = path.join(outputDir, '.prancheta-build-target.json');
const errors = [];

if (!existsSync(markerPath)) {
  errors.push(`Build-target marker not found in ${outputDir}. Rebuild with --mode store.`);
} else {
  try {
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    if (marker.target !== 'store') {
      errors.push(`Build target is ${String(marker.target)}; expected store.`);
    }
  } catch {
    errors.push('Build-target marker is invalid JSON.');
  }
}

if (!existsSync(outputDir) || !statSync(outputDir).isDirectory()) {
  errors.push(`Build output directory does not exist: ${outputDir}`);
} else {
  const files = [];
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(fullPath);
      else if (entry.isFile()) files.push(fullPath);
    }
  };
  visit(outputDir);

  if (!files.some((file) => path.basename(file).toLowerCase() === 'index.html')) {
    errors.push('Build output is missing index.html.');
  }

  const forbiddenFile = /(?:privateRealCatalog|privateRealWorld2027(?:_1)?)\.(?:ts|json)$/i;
  const forbiddenSourceMarkers = [
    'privateRealCatalog.ts',
    'privateRealWorld2027.json',
    'privateRealWorld2027_1.json',
  ];
  for (const file of files) {
    const relative = path.relative(outputDir, file).replaceAll('\\', '/');
    if (/\.map$/i.test(file)) errors.push(`Source map is not allowed in the public build: ${relative}`);
    if (forbiddenFile.test(path.basename(file))) {
      errors.push(`Private data source file found in public build: ${relative}`);
    }
    if (/\.(?:js|mjs|cjs|html|css|json)$/i.test(file)) {
      const content = readFileSync(file, 'utf8');
      for (const marker of forbiddenSourceMarkers) {
        if (content.includes(marker)) {
          errors.push(`Private source marker "${marker}" found in public output: ${relative}`);
        }
      }
    }
  }
}

if (errors.length > 0) {
  console.error('Public build check failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Public build check passed: store mode, ${outputDir}`);
}
