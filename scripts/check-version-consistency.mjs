import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath) => readFileSync(path.join(root, relativePath), 'utf8');
const errors = [];

function requireMatch(text, pattern, label, group = 1) {
  const match = text.match(pattern);
  if (!match) {
    errors.push(`Could not read ${label}.`);
    return undefined;
  }
  return match[group];
}

function normalizeSemVer(value, label) {
  const normalized = value?.replace(/^v/, '');
  const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
  if (!normalized || !semver.test(normalized)) {
    errors.push(`${label} is not a valid SemVer version: ${value ?? '(missing)'}`);
    return undefined;
  }
  return normalized;
}

const packageJson = JSON.parse(read('package.json'));
const tauriJson = JSON.parse(read('src-tauri/tauri.conf.json'));
const cargoToml = read('src-tauri/Cargo.toml');
const cargoLock = read('src-tauri/Cargo.lock');
const constantsTs = read('src/game/constants.ts');
const androidGradle = read('android/app/build.gradle');

const versions = {
  'package.json': packageJson.version,
  'src/game/constants.ts': requireMatch(constantsTs, /\bversion:\s*['"]([^'"]+)['"]/, 'game version'),
  'src-tauri/tauri.conf.json': tauriJson.version,
  'src-tauri/Cargo.toml': requireMatch(cargoToml, /^version\s*=\s*"([^"]+)"/m, 'Cargo package version'),
  'src-tauri/Cargo.lock': requireMatch(
    cargoLock,
    /^name = "prancheta"\nversion = "([^"]+)"/m,
    'Cargo.lock package version',
  ),
  'android/app/build.gradle': requireMatch(androidGradle, /^\s*versionName\s+["']([^"']+)["']/m, 'Android versionName'),
};

let expected;
for (const [source, value] of Object.entries(versions)) {
  const normalized = normalizeSemVer(value, source);
  if (normalized) {
    if (expected === undefined) expected = normalized;
    else if (normalized !== expected) errors.push(`${source} has ${normalized}; expected ${expected}.`);
  }
}

const releaseTag = process.argv[2];
if (releaseTag !== undefined) {
  const tagPattern = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
  if (!tagPattern.test(releaseTag)) {
    errors.push('Release tag must be a valid v-prefixed SemVer value.');
  } else {
    const normalizedTag = releaseTag.slice(1);
    if (expected && normalizedTag !== expected) {
      errors.push(`Release tag ${releaseTag} does not match package version v${expected}. Use tag v${expected}.`);
    }
  }
}

const bundleTargets = tauriJson.bundle?.targets;
const wantsMsi = Array.isArray(bundleTargets) && bundleTargets.includes('msi');
if (wantsMsi) {
  const wixVersion = tauriJson.bundle?.windows?.wix?.version;
  const wixPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?$/;
  if (typeof wixVersion !== 'string' || !wixPattern.test(wixVersion)) {
    errors.push('src-tauri/tauri.conf.json bundle.windows.wix.version must be a numeric MSI version (major.minor.patch[.build]) because WiX rejects non-numeric pre-release identifiers.');
  } else {
    const [major, minor, patch, build] = wixVersion.split('.').map(Number);
    if (major > 255 || minor > 255 || patch > 65535 || (build !== undefined && build > 65535)) {
      errors.push(`src-tauri/tauri.conf.json bundle.windows.wix.version exceeds MSI limits: ${wixVersion}.`);
    }
  }
}

const versionCodeText = requireMatch(androidGradle, /^\s*versionCode\s+(\d+)\s*$/m, 'Android versionCode');
if (versionCodeText !== undefined) {
  const versionCode = Number(versionCodeText);
  if (!Number.isSafeInteger(versionCode) || versionCode < 1) {
    errors.push(`Android versionCode must be a positive safe integer; found ${versionCodeText}.`);
  }
}

if (errors.length > 0) {
  console.error('Version consistency check failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Version consistency check passed: ${expected} (Android versionCode ${versionCodeText}).`);
}
