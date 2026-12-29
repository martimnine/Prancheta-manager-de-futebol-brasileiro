import { Capacitor } from '@capacitor/core';

export type ExportResult =
  | { status: 'downloaded' | 'shared' | 'cancelled'; fileName: string }
  | { status: 'error'; fileName: string; error: string };

export interface NativeExportAdapter {
  clearPrevious(): Promise<void>;
  write(path: string, data: string): Promise<string>;
  append(path: string, data: string): Promise<void>;
  share(uri: string, fileName: string): Promise<void>;
}

export interface ExportEnvironment {
  native: NativeExportAdapter | null;
  download(fileName: string, content: string): void;
}

const EXPORT_DIR = 'exportacoes';
/** Blocos menores evitam estourar a ponte nativa com carreiras grandes. */
export const EXPORT_CHUNK_SIZE = 256 * 1024;

export function sanitizeFileName(fileName: string): string {
  const clean = fileName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^[.-]+/, '');
  return clean || 'prancheta.json';
}

export function splitIntoChunks(content: string, size = EXPORT_CHUNK_SIZE): string[] {
  if (content.length === 0) return [''];
  const chunks: string[] = [];
  let start = 0;
  while (start < content.length) {
    let end = Math.min(content.length, start + size);
    const last = content.charCodeAt(end - 1);
    if (end < content.length && last >= 0xd800 && last <= 0xdbff) end -= 1;
    chunks.push(content.slice(start, end));
    start = end;
  }
  return chunks;
}

function downloadInBrowser(fileName: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const capacitorAdapter: NativeExportAdapter = {
  async clearPrevious() {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    await Filesystem.rmdir({ path: EXPORT_DIR, directory: Directory.Cache, recursive: true });
  },
  async write(path, data) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const { uri } = await Filesystem.writeFile({
      path,
      data,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return uri;
  },
  async append(path, data) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    await Filesystem.appendFile({ path, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
  },
  async share(uri, fileName) {
    const { Share } = await import('@capacitor/share');
    await Share.share({ title: fileName, files: [uri], dialogTitle: 'Salvar ou enviar arquivo' });
  },
};

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function defaultEnvironment(): ExportEnvironment {
  return { native: isNativeApp() ? capacitorAdapter : null, download: downloadInBrowser };
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === 'string' ? message : '';
}

export async function exportJsonFile(
  requestedName: string,
  content: string | (() => string),
  env: ExportEnvironment = defaultEnvironment()
): Promise<ExportResult> {
  const fileName = sanitizeFileName(requestedName);
  try {
    const text = typeof content === 'function' ? content() : content;
    if (!env.native) {
      env.download(fileName, text);
      return { status: 'downloaded', fileName };
    }
    await env.native.clearPrevious().catch(() => undefined);
    const path = `${EXPORT_DIR}/${fileName}`;
    const [first, ...rest] = splitIntoChunks(text);
    const uri = await env.native.write(path, first);
    for (const chunk of rest) await env.native.append(path, chunk);
    try {
      await env.native.share(uri, fileName);
    } catch (error) {
      if (/cancel/i.test(errorText(error))) return { status: 'cancelled', fileName };
      throw error;
    }
    return { status: 'shared', fileName };
  } catch {
    return { status: 'error', fileName, error: 'Não foi possível exportar o arquivo. Tente novamente.' };
  }
}

export function describeExportResult(result: ExportResult): string {
  switch (result.status) {
    case 'downloaded':
      return `Arquivo ${result.fileName} baixado.`;
    case 'shared':
      return `Arquivo ${result.fileName} enviado.`;
    case 'cancelled':
      return 'Exportação cancelada.';
    case 'error':
      return result.error;
  }
}
