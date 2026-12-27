import type { ManifestComponent, ParsedManifest } from '../types/apk';

const RES_STRING_POOL_TYPE = 0x0001;
const RES_XML_TYPE = 0x0003;
const RES_XML_START_ELEMENT_TYPE = 0x0102;
const RES_XML_END_ELEMENT_TYPE = 0x0103;

const TYPE_INT_DEC = 0x10;
const TYPE_INT_HEX = 0x11;
const TYPE_INT_BOOLEAN = 0x12;
const TYPE_STRING = 0x03;

function readUint16LE(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function readUint32LE(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function readInt32LE(view: DataView, offset: number): number {
  return view.getInt32(offset, true);
}

function decodeLengthUtf8(bytes: Uint8Array, pos: number): { len: number; next: number } {
  const first = bytes[pos];
  if ((first & 0x80) !== 0) {
    const second = bytes[pos + 1];
    return { len: ((first & 0x7f) << 8) | second, next: pos + 2 };
  }
  return { len: first, next: pos + 1 };
}

function decodeLengthUtf16(view: DataView, pos: number): { len: number; next: number } {
  const first = view.getUint16(pos, true);
  if ((first & 0x8000) !== 0) {
    const second = view.getUint16(pos + 2, true);
    return { len: ((first & 0x7fff) << 16) | second, next: pos + 4 };
  }
  return { len: first, next: pos + 2 };
}

function parseStringPool(bytes: Uint8Array, offset: number): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (offset + 28 > bytes.length) return [];

  const headerSize = readUint16LE(view, offset + 2);
  const stringCount = readUint32LE(view, offset + 8);
  const flags = readUint32LE(view, offset + 16);
  const stringsStart = readUint32LE(view, offset + 20);
  const isUtf8 = (flags & 0x00000100) !== 0;

  const offsetsBase = offset + headerSize;
  const dataBase = offset + stringsStart;
  const result: string[] = [];

  for (let i = 0; i < stringCount; i++) {
    const entryOffsetPos = offsetsBase + i * 4;
    if (entryOffsetPos + 4 > bytes.length) break;
    const strRelOffset = readUint32LE(view, entryOffsetPos);
    const strPos = dataBase + strRelOffset;
    if (strPos >= bytes.length) {
      result.push('');
      continue;
    }

    if (isUtf8) {
      const charLenInfo = decodeLengthUtf8(bytes, strPos);
      const byteLenInfo = decodeLengthUtf8(bytes, charLenInfo.next);
      const start = byteLenInfo.next;
      const end = Math.min(start + byteLenInfo.len, bytes.length);
      const slice = bytes.subarray(start, end);
      result.push(new TextDecoder('utf-8', { fatal: false }).decode(slice));
    } else {
      const charLenInfo = decodeLengthUtf16(view, strPos);
      const start = charLenInfo.next;
      const byteLen = charLenInfo.len * 2;
      const end = Math.min(start + byteLen, bytes.length);
      const slice = bytes.subarray(start, end);
      result.push(new TextDecoder('utf-16le', { fatal: false }).decode(slice));
    }
  }

  return result;
}

function emptyManifest(sourceFormat: ParsedManifest['sourceFormat']): ParsedManifest {
  return {
    packageName: 'com.unknown.game',
    versionCode: null,
    versionName: '1.0',
    minSdkVersion: null,
    targetSdkVersion: null,
    compileSdkVersion: null,
    permissions: [],
    glEsVersion: null,
    usesCleartextTraffic: null,
    components: [],
    sourceFormat,
  };
}

export function parseAndroidManifestBinary(bytes: Uint8Array): ParsedManifest {
  if (bytes.length < 8) {
    return emptyManifest('binary-axml');
  }

  const headerText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(64, bytes.length)));
  if (headerText.trimStart().startsWith('<?xml') || headerText.trimStart().startsWith('<manifest')) {
    return parseAndroidManifestText(new TextDecoder('utf-8', { fatal: false }).decode(bytes));
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const rootType = readUint16LE(view, 0);
  if (rootType !== RES_XML_TYPE) {
    return emptyManifest('binary-axml');
  }

  const rootHeaderSize = readUint16LE(view, 2);
  const totalSize = Math.min(readUint32LE(view, 4), bytes.length);

  const manifest = emptyManifest('binary-axml');
  let stringPool: string[] = [];
  let cursor = rootHeaderSize;

  let currentComponent: ManifestComponent | null = null;

  while (cursor + 8 <= totalSize) {
    const chunkType = readUint16LE(view, cursor);
    const chunkHeaderSize = readUint16LE(view, cursor + 2);
    const chunkSize = readUint32LE(view, cursor + 4);
    if (chunkSize < 8 || cursor + chunkSize > totalSize) break;

    if (chunkType === RES_STRING_POOL_TYPE) {
      stringPool = parseStringPool(bytes, cursor);
    } else if (chunkType === RES_XML_START_ELEMENT_TYPE) {
      const extOffset = cursor + chunkHeaderSize;
      if (extOffset + 20 <= cursor + chunkSize) {
        const nameIdx = readInt32LE(view, extOffset + 4);
        const attrStart = readUint16LE(view, extOffset + 8);
        const attrSize = readUint16LE(view, extOffset + 10);
        const attrCount = readUint16LE(view, extOffset + 12);
        const tagName = stringPool[nameIdx] ?? '';

        const attrs: Record<string, string | number | boolean> = {};
        const attrBase = extOffset + attrStart;

        for (let i = 0; i < attrCount; i++) {
          const aOff = attrBase + i * attrSize;
          if (aOff + 20 > cursor + chunkSize) break;
          const attrNameIdx = readInt32LE(view, aOff + 4);
          const rawValueIdx = readInt32LE(view, aOff + 8);
          const dataType = bytes[aOff + 15];
          const data = readInt32LE(view, aOff + 16);
          const attrName = stringPool[attrNameIdx] ?? '';
          if (!attrName) continue;

          if (rawValueIdx >= 0 && rawValueIdx < stringPool.length) {
            attrs[attrName] = stringPool[rawValueIdx];
          } else if (dataType === TYPE_STRING && data >= 0 && data < stringPool.length) {
            attrs[attrName] = stringPool[data];
          } else if (dataType === TYPE_INT_BOOLEAN) {
            attrs[attrName] = data !== 0;
          } else if (dataType === TYPE_INT_DEC) {
            attrs[attrName] = data;
          } else if (dataType === TYPE_INT_HEX) {
            attrs[attrName] = `0x${(data >>> 0).toString(16).padStart(8, '0')}`;
          } else {
            attrs[attrName] = data;
          }
        }

        if (tagName === 'manifest') {
          if (typeof attrs.package === 'string') manifest.packageName = attrs.package;
          if (typeof attrs.versionCode === 'number') manifest.versionCode = attrs.versionCode;
          if (typeof attrs.versionName === 'string') manifest.versionName = attrs.versionName;
          if (typeof attrs.compileSdkVersion === 'number') {
            manifest.compileSdkVersion = attrs.compileSdkVersion;
          }
        } else if (tagName === 'uses-sdk') {
          if (typeof attrs.minSdkVersion === 'number') manifest.minSdkVersion = attrs.minSdkVersion;
          if (typeof attrs.targetSdkVersion === 'number') manifest.targetSdkVersion = attrs.targetSdkVersion;
        } else if (tagName === 'uses-permission' || tagName === 'uses-permission-sdk-23') {
          if (typeof attrs.name === 'string' && !manifest.permissions.includes(attrs.name)) {
            manifest.permissions.push(attrs.name);
          }
        } else if (tagName === 'uses-feature') {
          if (attrs.glEsVersion !== undefined) {
            const raw = attrs.glEsVersion;
            if (typeof raw === 'number') {
              const major = (raw >>> 16) & 0xffff;
              const minor = raw & 0xffff;
              manifest.glEsVersion = `${major}.${minor}`;
            } else {
              manifest.glEsVersion = String(raw);
            }
          }
        } else if (tagName === 'application') {
          if (typeof attrs.usesCleartextTraffic === 'boolean') {
            manifest.usesCleartextTraffic = attrs.usesCleartextTraffic;
          }
        } else if (
          tagName === 'activity' ||
          tagName === 'service' ||
          tagName === 'receiver' ||
          tagName === 'provider'
        ) {
          currentComponent = {
            tag: tagName,
            name: typeof attrs.name === 'string' ? attrs.name : `(unnamed ${tagName})`,
            hasIntentFilter: false,
            exported: typeof attrs.exported === 'boolean' ? attrs.exported : null,
          };
          manifest.components.push(currentComponent);
        } else if (tagName === 'intent-filter' && currentComponent) {
          currentComponent.hasIntentFilter = true;
        }
      }
    } else if (chunkType === RES_XML_END_ELEMENT_TYPE) {
      const extOffset = cursor + chunkHeaderSize;
      if (extOffset + 8 <= cursor + chunkSize) {
        const nameIdx = readInt32LE(view, extOffset + 4);
        const tagName = stringPool[nameIdx] ?? '';
        if (
          tagName === 'activity' ||
          tagName === 'service' ||
          tagName === 'receiver' ||
          tagName === 'provider'
        ) {
          currentComponent = null;
        }
      }
    }

    cursor += chunkSize;
  }

  return manifest;
}

export function parseAndroidManifestText(xml: string): ParsedManifest {
  const manifest = emptyManifest('text-xml');

  const pkgMatch = xml.match(/package\s*=\s*["']([^"']+)["']/);
  if (pkgMatch) manifest.packageName = pkgMatch[1];

  const vcMatch = xml.match(/android:versionCode\s*=\s*["'](\d+)["']/);
  if (vcMatch) manifest.versionCode = Number.parseInt(vcMatch[1], 10);

  const vnMatch = xml.match(/android:versionName\s*=\s*["']([^"']+)["']/);
  if (vnMatch) manifest.versionName = vnMatch[1];

  const minMatch = xml.match(/android:minSdkVersion\s*=\s*["'](\d+)["']/);
  if (minMatch) manifest.minSdkVersion = Number.parseInt(minMatch[1], 10);

  const targetMatch = xml.match(/android:targetSdkVersion\s*=\s*["'](\d+)["']/);
  if (targetMatch) manifest.targetSdkVersion = Number.parseInt(targetMatch[1], 10);

  const compileMatch = xml.match(/android:compileSdkVersion\s*=\s*["'](\d+)["']/);
  if (compileMatch) manifest.compileSdkVersion = Number.parseInt(compileMatch[1], 10);

  const glMatch = xml.match(/android:glEsVersion\s*=\s*["'](0x[0-9a-fA-F]+)["']/);
  if (glMatch) {
    const num = Number.parseInt(glMatch[1], 16);
    manifest.glEsVersion = `${(num >>> 16) & 0xffff}.${num & 0xffff}`;
  }

  const cleartextMatch = xml.match(/android:usesCleartextTraffic\s*=\s*["'](true|false)["']/);
  if (cleartextMatch) {
    manifest.usesCleartextTraffic = cleartextMatch[1] === 'true';
  }

  const permRegex = /<uses-permission(?:-sdk-23)?[^>]*android:name\s*=\s*["']([^"']+)["']/g;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = permRegex.exec(xml)) !== null) {
    if (!manifest.permissions.includes(pMatch[1])) {
      manifest.permissions.push(pMatch[1]);
    }
  }

  const compRegex = /<(activity|service|receiver|provider)\b([^>]*)(?:\/>|>([\s\S]*?)<\/\1>)/g;
  let cMatch: RegExpExecArray | null;
  while ((cMatch = compRegex.exec(xml)) !== null) {
    const tag = cMatch[1] as ManifestComponent['tag'];
    const attrsStr = cMatch[2];
    const inner = cMatch[3] ?? '';
    const nameMatch = attrsStr.match(/android:name\s*=\s*["']([^"']+)["']/);
    const expMatch = attrsStr.match(/android:exported\s*=\s*["'](true|false)["']/);
    manifest.components.push({
      tag,
      name: nameMatch ? nameMatch[1] : `(unnamed ${tag})`,
      hasIntentFilter: inner.includes('<intent-filter'),
      exported: expMatch ? expMatch[1] === 'true' : null,
    });
  }

  return manifest;
}
