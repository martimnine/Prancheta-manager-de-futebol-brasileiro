import JSZip from 'jszip';

export type ArchiveDataKind = 'sqlite' | 'json' | 'csv' | 'xml' | 'text' | 'binary-asset';

export interface ArchiveDataEntry {
  path: string;
  name: string;
  kind: ArchiveDataKind;
  sizeBytes: number;
  bytes: Uint8Array;
}

export interface ExtractedGameDataPackage {
  archiveName: string;
  archiveFormat: 'apk' | 'obb' | 'zip' | 'single-db' | 'single-text';
  archiveBytes: Uint8Array | null;
  entries: ArchiveDataEntry[];
  totalArchiveFiles: number;
}

const SQLITE_HEADER = [
  0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33, 0x00,
]; // "SQLite format 3\0"

export function isSqliteBuffer(bytes: Uint8Array): boolean {
  if (bytes.length < SQLITE_HEADER.length) return false;
  for (let i = 0; i < SQLITE_HEADER.length; i++) {
    if (bytes[i] !== SQLITE_HEADER[i]) return false;
  }
  return true;
}

function classifyFileKind(path: string, bytes: Uint8Array): ArchiveDataKind {
  if (isSqliteBuffer(bytes)) return 'sqlite';
  const lower = path.toLowerCase();
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.csv') || lower.endsWith('.tsv')) return 'csv';
  if (lower.endsWith('.xml') || lower.endsWith('.plist')) {
    const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 32));
    if (head.trimStart().startsWith('<')) return 'xml';
    return 'binary-asset';
  }
  if (lower.endsWith('.txt') || lower.endsWith('.ini') || lower.endsWith('.cfg') || lower.endsWith('.lua')) {
    return 'text';
  }
  return 'binary-asset';
}

const SKIP_PREFIXES = ['META-INF/', 'res/drawable', 'res/mipmap', 'kotlin/', 'okhttp3/'];

export async function extractEditableDataFromFile(
  fileName: string,
  buffer: ArrayBuffer | Uint8Array
): Promise<ExtractedGameDataPackage> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const lowerName = fileName.toLowerCase();

  // Direct standalone SQLite database (.db / .sqlite / SQLite magic)
  if (isSqliteBuffer(bytes)) {
    return {
      archiveName: fileName,
      archiveFormat: 'single-db',
      archiveBytes: null,
      totalArchiveFiles: 1,
      entries: [
        {
          path: fileName,
          name: fileName,
          kind: 'sqlite',
          sizeBytes: bytes.byteLength,
          bytes,
        },
      ],
    };
  }

  // Direct standalone JSON / CSV / XML
  if (lowerName.endsWith('.json') || lowerName.endsWith('.csv') || lowerName.endsWith('.xml')) {
    const kind = classifyFileKind(fileName, bytes);
    return {
      archiveName: fileName,
      archiveFormat: 'single-text',
      archiveBytes: null,
      totalArchiveFiles: 1,
      entries: [
        {
          path: fileName,
          name: fileName,
          kind,
          sizeBytes: bytes.byteLength,
          bytes,
        },
      ],
    };
  }

  // ZIP / APK / OBB archive
  const zip = await JSZip.loadAsync(bytes);
  const allFiles = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
  const entries: ArchiveDataEntry[] = [];

  for (const path of allFiles) {
    if (SKIP_PREFIXES.some((p) => path.startsWith(p))) continue;
    if (path.endsWith('.dex') || path.endsWith('.so') || path.endsWith('.arsc')) continue;
    if (/\.(png|jpg|jpeg|webp|ogg|mp3|wav|ttf|otf)$/i.test(path)) continue;

    const entry = zip.file(path);
    if (!entry) continue;
    const entryBytes = await entry.async('uint8array');
    const kind = classifyFileKind(path, entryBytes);

    // Keep all editable text/db files, plus list large binary assets in assets/ so user sees OBB/pak structure
    if (kind !== 'binary-asset' || path.startsWith('assets/')) {
      const parts = path.split('/');
      entries.push({
        path,
        name: parts[parts.length - 1] || path,
        kind,
        sizeBytes: entryBytes.byteLength,
        bytes: entryBytes,
      });
    }
  }

  // Sort SQLite first, then JSON/CSV/XML, then text, then binary assets
  const order: Record<ArchiveDataKind, number> = {
    sqlite: 0,
    json: 1,
    csv: 2,
    xml: 3,
    text: 4,
    'binary-asset': 5,
  };
  entries.sort((a, b) => order[a.kind] - order[b.kind] || a.path.localeCompare(b.path));

  const archiveFormat: ExtractedGameDataPackage['archiveFormat'] = lowerName.endsWith('.obb')
    ? 'obb'
    : lowerName.endsWith('.zip')
      ? 'zip'
      : 'apk';

  return {
    archiveName: fileName,
    archiveFormat,
    archiveBytes: bytes,
    entries,
    totalArchiveFiles: allFiles.length,
  };
}

export async function repackArchiveWithEdits(
  originalArchiveBytes: Uint8Array,
  edits: Map<string, Uint8Array>
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(originalArchiveBytes);
  for (const [path, content] of edits.entries()) {
    zip.file(path, content);
  }
  return zip.generateAsync({ type: 'uint8array' });
}
