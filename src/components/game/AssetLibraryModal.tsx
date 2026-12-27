import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  ExternalLink,
  FolderSync,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearPrivateAssetManifest,
  computeAssetAuditReport,
  DEFAULT_DRIVE_FOLDER_ID,
  getCombinedAssetManifest,
  getMemoryCachedAssetUrl,
  hydratePrivateAssetBlobs,
  loadAssetOverrides,
  loadDriveSyncMeta,
  loadPrivateAssetManifest,
  removeAssetOverride,
  saveAssetOverride,
} from '../../assets/assetCache';
import {
  clearDriveAccessToken,
  getDriveAccessToken,
  initDriveAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
} from '../../assets/driveAuth';
import {
  reindexPrivateManifest,
  syncGoogleDriveLibrary,
  type DriveImportProgress,
} from '../../assets/driveImporter';
import { ASSET_CREDITS, auditAssetLicense } from '../../assets/licenseRegistry';
import type {
  AssetCategory,
  AssetEntityType,
  AssetManifestEntry,
  AssetUsageStatus,
} from '../../assets/types';
import { CLUB_TEMPLATES } from '../../data/seed/clubs';
import type { DataProfileId } from '../../data/packs/types';
import { DATA_PROFILE_LABELS } from '../../game/constants';

interface AssetLibraryModalProps {
  isOpen: boolean;
  activeProfile: DataProfileId;
  onClose: () => void;
  onLibraryChanged?: () => void;
}

const CATEGORY_LABELS: Record<AssetCategory, string> = {
  'coach-avatar': 'Avatar Técnico',
  'coach-portrait': 'Retrato Técnico',
  'club-crest': 'Escudo Clube',
  'club-kit': 'Uniforme',
  'player-photo': 'Foto Atleta',
  'staff-photo': 'Comissão',
  stadium: 'Estádio',
  background: 'Background',
  logo: 'Logo',
  icon: 'Ícone',
  'html-screen': 'Tela HTML',
  'html-component': 'Componente HTML',
  font: 'Fonte',
  texture: 'Textura',
  audio: 'Áudio',
  other: 'Outro',
};

export function AssetLibraryModal({
  isOpen,
  activeProfile,
  onClose,
  onLibraryChanged,
}: AssetLibraryModalProps) {
  const [tab, setTab] = useState<'library' | 'credits'>('library');
  const [folderInput, setFolderInput] = useState(
    () => `https://drive.google.com/drive/folders/${loadDriveSyncMeta().folderId || DEFAULT_DRIVE_FOLDER_ID}`
  );
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(
    () => loadDriveSyncMeta().accountEmail ?? null
  );
  const [driveToken, setDriveToken] = useState<string | null>(() => getDriveAccessToken());
  const [authLoading, setAuthLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState<DriveImportProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const [overrideTarget, setOverrideTarget] = useState<AssetManifestEntry | null>(null);
  const [overrideEntityId, setOverrideEntityId] = useState<string>(CLUB_TEMPLATES[0].id);
  const [overrideCategory, setOverrideCategory] = useState<AssetCategory>('club-crest');

  useEffect(() => {
    if (!isOpen) return;
    void hydratePrivateAssetBlobs().then(() => setRefreshTick((t) => t + 1));
    const unsub = initDriveAuth(
      (user, token) => {
        setDriveUserEmail(user.email ?? user.displayName ?? 'Conta Google');
        setDriveToken(token);
      },
      () => {
        setDriveToken(null);
      }
    );
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unsub();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const manifest = useMemo(
    () => getCombinedAssetManifest(activeProfile),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProfile, refreshTick]
  );

  const overrides = useMemo(
    () => loadAssetOverrides(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshTick]
  );

  const report = useMemo(
    () =>
      computeAssetAuditReport(
        activeProfile,
        Boolean(driveToken),
        CLUB_TEMPLATES.length,
        Object.keys(brokenIds).length
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProfile, driveToken, brokenIds, refreshTick]
  );

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return manifest.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && entry.usageStatus !== statusFilter && entry.importStatus !== statusFilter) {
        return false;
      }
      if (q && !entry.originalName.toLowerCase().includes(q) && !entry.normalizedKey.includes(q)) {
        return false;
      }
      return true;
    });
  }, [manifest, categoryFilter, statusFilter, query]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await signInWithGoogleDrive();
      setDriveToken(res.accessToken);
      setDriveUserEmail(res.user.email ?? res.user.displayName ?? 'Conta Google');
      setStatusMsg('Conta Google conectada com permissão somente leitura ao Google Drive.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha na autenticação com o Google.';
      setErrorMsg(`Não foi possível conectar ao Google Drive: ${msg}`);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSyncDrive = async () => {
    if (!driveToken) {
      setErrorMsg('Conecte sua conta Google primeiro para ler a pasta do Google Drive.');
      return;
    }
    setSyncing(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const imported = await syncGoogleDriveLibrary({
        accessToken: driveToken,
        folderInput,
        accountEmail: driveUserEmail ?? undefined,
        onProgress: (p) => setProgress(p),
      });
      setRefreshTick((t) => t + 1);
      onLibraryChanged?.();
      setStatusMsg(
        `Sincronização concluída: ${imported.length} arquivo(s) catalogados na biblioteca privada.`
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_401') {
        clearDriveAccessToken();
        setDriveToken(null);
        setErrorMsg('Sessão do Google Drive expirada. Entre novamente com sua conta Google.');
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Falha ao importar arquivos do Google Drive.'
        );
      }
    } finally {
      setSyncing(false);
      setProgress(null);
    }
  };

  const handleReindex = () => {
    const priv = loadPrivateAssetManifest();
    reindexPrivateManifest(priv);
    setRefreshTick((t) => t + 1);
    onLibraryChanged?.();
    setStatusMsg('Manifest reindexado com as regras atuais de normalização e overrides.');
  };

  const handleSaveOverride = () => {
    if (!overrideTarget) return;
    const entityType: AssetEntityType =
      overrideCategory === 'coach-portrait' || overrideCategory === 'coach-avatar'
        ? 'coach'
        : overrideCategory === 'club-crest' || overrideCategory === 'club-kit'
          ? 'club'
          : overrideCategory === 'stadium'
            ? 'stadium'
            : 'ui';
    saveAssetOverride({
      originalName: overrideTarget.originalName,
      entityType,
      entityId: entityType === 'coach' ? `coach-gallery:${overrideTarget.normalizedKey}` : overrideEntityId,
      category: overrideCategory,
    });
    reindexPrivateManifest(loadPrivateAssetManifest());
    setOverrideTarget(null);
    setRefreshTick((t) => t + 1);
    onLibraryChanged?.();
    setStatusMsg(`Override salvo para "${overrideTarget.originalName}".`);
  };

  const handleClearPrivate = () => {
    clearPrivateAssetManifest();
    setRefreshTick((t) => t + 1);
    onLibraryChanged?.();
    setStatusMsg('Cache local da biblioteca do Google Drive limpo.');
  };

  const handleSignOut = async () => {
    await signOutGoogleDrive();
    setDriveToken(null);
    setDriveUserEmail(null);
    setStatusMsg('Desconectado do Google Drive.');
  };

  const privateCount = loadPrivateAssetManifest().length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="asset-library-title"
    >
      <div className="stadium-panel flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 id="asset-library-title" className="font-display text-xl font-bold uppercase tracking-wide">
              Biblioteca de Assets &amp; Google Drive
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              Perfil ativo: <strong style={{ color: 'var(--color-info)' }}>{DATA_PROFILE_LABELS[activeProfile]}</strong> · Separação estrita entre universo fictício e base real privada.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('library')}
              className={`focus-ring rounded-[4px] border px-3 py-1.5 text-xs font-bold ${
                tab === 'library' ? 'border-[#6CC4F5] bg-[#6CC4F5]/15 text-white' : 'border-white/15 text-slate-300'
              }`}
            >
              Inventário &amp; Drive
            </button>
            <button
              type="button"
              onClick={() => setTab('credits')}
              className={`focus-ring rounded-[4px] border px-3 py-1.5 text-xs font-bold ${
                tab === 'credits' ? 'border-[#6CC4F5] bg-[#6CC4F5]/15 text-white' : 'border-white/15 text-slate-300'
              }`}
            >
              Licenças &amp; Créditos
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar biblioteca de assets"
              className="focus-ring rounded p-1.5 hover:bg-white/10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {tab === 'credits' ? (
            <div className="space-y-4">
              <div className="stadium-panel-alt p-4">
                <div className="flex items-center gap-2 font-display text-base font-bold uppercase">
                  <ShieldCheck className="h-4 w-4" style={{ color: 'var(--color-success)' }} aria-hidden="true" />
                  <span>Política de Licenciamento e Separação de Pacotes</span>
                </div>
                <p className="mt-1" style={{ color: 'var(--color-text-secondary)' }}>
                  O pacote público (`fictional`) aceita somente assets próprios, CC0 ou CC-BY registrados. Assets com licença NC, ND, GPL ou desconhecida são bloqueados automaticamente. Assets do Google Drive ficam isolados em `private-real`.
                </p>
              </div>

              <div className="space-y-2">
                {ASSET_CREDITS.map((item) => {
                  const gate = auditAssetLicense(item.license, activeProfile);
                  return (
                    <div
                      key={item.id}
                      className="stadium-panel-alt flex flex-wrap items-start justify-between gap-3 p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white">{item.title}</div>
                        <div className="mt-0.5 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                          Autor: {item.author} · Licença: <strong className="uppercase">{item.license}</strong> · Perfil: <strong>{item.profile}</strong>
                        </div>
                        {item.notes && (
                          <p className="mt-1 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                            {item.notes}
                          </p>
                        )}
                      </div>
                      <span
                        className="rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                        style={{
                          backgroundColor:
                            gate.status === 'approved'
                              ? 'rgba(21,122,58,0.22)'
                              : gate.status === 'pending'
                                ? 'rgba(255,197,61,0.18)'
                                : 'rgba(214,102,102,0.2)',
                          color:
                            gate.status === 'approved'
                              ? '#86EFAC'
                              : gate.status === 'pending'
                                ? '#FFC53D'
                                : '#FCA5A5',
                        }}
                      >
                        {gate.status === 'approved' ? 'Aprovado' : gate.status === 'pending' ? 'Revisão' : 'Bloqueado'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {/* Google Drive Connector Panel */}
              <div className="stadium-panel-alt space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Cloud className="h-4 w-4" style={{ color: 'var(--color-info)' }} aria-hidden="true" />
                    <span className="font-display text-sm font-bold uppercase">
                      Conector Oficial do Google Drive (Somente Leitura · Perfil Real Privado)
                    </span>
                  </div>
                  {driveToken ? (
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-emerald-300">
                        Conectado: {driveUserEmail ?? 'Conta Google'}
                      </span>
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="stadium-panel focus-ring inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <LogOut className="h-3 w-3" aria-hidden="true" />
                        <span>Sair</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={handleGoogleSignIn}
                      className="focus-ring inline-flex items-center gap-2.5 rounded-[4px] border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#1F1F1F] shadow-sm hover:bg-slate-50 disabled:opacity-60"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden="true">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      </svg>
                      <span>{authLoading ? 'Conectando...' : 'Sign in with Google'}</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <label className="min-w-[240px] flex-1">
                    <span className="block text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                      URL ou ID da pasta do Google Drive (varredura recursiva sem alterar arquivos originais):
                    </span>
                    <input
                      type="text"
                      value={folderInput}
                      onChange={(e) => setFolderInput(e.target.value)}
                      className="stadium-panel focus-ring mt-1 w-full px-3 py-2 font-mono text-xs"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={!driveToken || syncing}
                    onClick={handleSyncDrive}
                    className="btn-action focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2 text-xs font-bold disabled:opacity-45"
                  >
                    <FolderSync className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{syncing ? 'Importando...' : 'Importar Pasta do Drive'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReindex}
                    className="stadium-panel focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-3 py-2 text-xs font-semibold hover:brightness-110"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reindexar</span>
                  </button>

                  {privateCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearPrivate}
                      className="stadium-panel focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-3 py-2 text-xs font-semibold text-red-300 hover:brightness-110"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Limpar Drive ({privateCount})</span>
                    </button>
                  )}
                </div>

                {progress && (
                  <div className="rounded border border-[#6CC4F5]/40 bg-[#6CC4F5]/10 px-3 py-2 font-mono text-[11px]">
                    Pastas varridas: {progress.scannedFolders} · Arquivos encontrados: {progress.foundFiles} · Imagens em cache offline: {progress.cachedImages} · Atual: {progress.currentPath}
                  </div>
                )}

                {activeProfile === 'fictional' && privateCount > 0 && (
                  <div className="rounded border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                    Existem {privateCount} arquivo(s) importados do Google Drive em cache local, mas eles estão ocultos porque o perfil ativo é <strong>Universo fictício</strong>. Ative <strong>Base real privada</strong> em Base de Dados para usá-los.
                  </div>
                )}

                {errorMsg && (
                  <div className="flex items-center gap-2 rounded border border-red-500/40 bg-red-500/15 px-3 py-2 text-red-200">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {statusMsg && (
                  <div className="flex items-center gap-2 rounded border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{statusMsg}</span>
                  </div>
                )}
              </div>

              {/* Diagnostic KPI Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {[
                  { label: 'Total no Perfil', value: report.totalFound },
                  { label: 'Importados', value: report.importedCount },
                  { label: 'Em uso', value: report.usedCount },
                  { label: 'Sem vínculo', value: report.unmatchedCount },
                  { label: 'Ambíguos', value: report.ambiguousCount },
                  { label: 'Duplicados', value: report.duplicateCount },
                  { label: 'Incompatíveis', value: report.incompatibleCount },
                  { label: 'Telas HTML', value: report.htmlScreensCount },
                  { label: 'Quebradas', value: report.brokenCount },
                  { label: 'Clubes sem asset', value: report.entitiesWithoutAsset },
                ].map((kpi) => (
                  <div key={kpi.label} className="stadium-panel-alt p-2.5">
                    <div className="text-[10px] uppercase" style={{ color: 'var(--color-text-secondary)' }}>
                      {kpi.label}
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold tabular-nums">{kpi.value}</div>
                  </div>
                ))}
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <label className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Buscar arquivo na biblioteca"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por nome original ou chave normalizada..."
                    className="stadium-panel focus-ring w-full py-2 pl-8 pr-3 text-xs"
                  />
                </label>

                <select
                  aria-label="Filtrar categoria"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="stadium-panel px-2.5 py-2 text-xs"
                >
                  <option value="all">Todas categorias</option>
                  {(Object.keys(CATEGORY_LABELS) as AssetCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrar status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="stadium-panel px-2.5 py-2 text-xs"
                >
                  <option value="all">Todos status</option>
                  <option value="used">Em uso</option>
                  <option value="unused">Sem uso</option>
                  <option value="ambiguous">Ambíguo</option>
                  <option value="unmatched">Sem correspondência</option>
                  <option value="duplicate">Duplicado</option>
                  <option value="incompatible">Incompatível</option>
                </select>
              </div>

              {/* Override modal inline */}
              {overrideTarget && (
                <div className="stadium-panel-alt border-[#FFC53D]/40 p-3.5">
                  <div className="font-bold text-[#FFC53D]">
                    Confirmar vínculo manual (Override): {overrideTarget.originalName}
                  </div>
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <label>
                      <span className="block text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                        Categoria
                      </span>
                      <select
                        value={overrideCategory}
                        onChange={(e) => setOverrideCategory(e.target.value as AssetCategory)}
                        className="stadium-panel mt-1 px-2 py-1.5 text-xs"
                      >
                        <option value="coach-portrait">Retrato do Técnico</option>
                        <option value="coach-avatar">Avatar do Técnico</option>
                        <option value="club-crest">Escudo do Clube</option>
                        <option value="club-kit">Uniforme do Clube</option>
                        <option value="stadium">Estádio</option>
                        <option value="background">Background</option>
                      </select>
                    </label>
                    {(overrideCategory === 'club-crest' ||
                      overrideCategory === 'club-kit' ||
                      overrideCategory === 'stadium') && (
                      <label>
                        <span className="block text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                          Clube alvo
                        </span>
                        <select
                          value={overrideEntityId}
                          onChange={(e) => setOverrideEntityId(e.target.value)}
                          className="stadium-panel mt-1 px-2 py-1.5 text-xs"
                        >
                          {CLUB_TEMPLATES.map((club) => (
                            <option key={club.id} value={club.id}>
                              {club.shortName} · {club.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveOverride}
                      className="btn-confirm focus-ring rounded px-3 py-1.5 text-xs font-bold"
                    >
                      Salvar vínculo
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverrideTarget(null)}
                      className="stadium-panel focus-ring rounded px-3 py-1.5 text-xs"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {/* Asset list */}
              <div className="max-h-72 overflow-y-auto rounded-[6px] border border-white/10">
                {filteredEntries.length === 0 ? (
                  <div className="p-6 text-center" style={{ color: 'var(--color-text-secondary)' }}>
                    Nenhum arquivo encontrado com os filtros atuais.
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-[#172235] text-[10px] uppercase text-slate-300">
                      <tr>
                        <th className="px-3 py-2">Preview</th>
                        <th className="px-3 py-2">Arquivo Original</th>
                        <th className="px-3 py-2">Categoria</th>
                        <th className="px-3 py-2">Origem</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredEntries.slice(0, 120).map((entry) => {
                        const previewSrc =
                          getMemoryCachedAssetUrl(entry.cachedBlobKey) ??
                          (entry.mimeType.startsWith('image/') ? entry.localPath : undefined);
                        const hasOverride = Boolean(overrides[entry.originalName]);
                        return (
                          <tr key={entry.id} className="hover:bg-white/5">
                            <td className="px-3 py-2">
                              {previewSrc ? (
                                <img
                                  src={previewSrc}
                                  alt={entry.originalName}
                                  loading="lazy"
                                  onError={() =>
                                    setBrokenIds((prev) => ({ ...prev, [entry.id]: true }))
                                  }
                                  className="h-9 w-12 rounded border border-white/10 object-cover"
                                />
                              ) : (
                                <div className="flex h-9 w-12 items-center justify-center rounded border border-white/10 bg-black/30">
                                  <ImageIcon className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <div className="max-w-[240px] truncate font-semibold text-white" title={entry.originalName}>
                                {entry.originalName}
                              </div>
                              <div className="max-w-[240px] truncate font-mono text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                                {entry.drivePath ?? entry.localPath ?? entry.normalizedKey}
                              </div>
                            </td>
                            <td className="px-3 py-2 font-mono text-[11px]">
                              {CATEGORY_LABELS[entry.category]}
                            </td>
                            <td className="px-3 py-2 font-mono text-[10px]">
                              {entry.origin === 'google-drive' ? 'Google Drive' : 'Local'}
                            </td>
                            <td className="px-3 py-2">
                              <StatusPill status={entry.usageStatus} duplicate={entry.importStatus === 'duplicate'} />
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOverrideTarget(entry);
                                    setOverrideCategory(entry.category);
                                    if (entry.entityId && CLUB_TEMPLATES.some((c) => c.id === entry.entityId)) {
                                      setOverrideEntityId(entry.entityId);
                                    }
                                  }}
                                  className="stadium-panel focus-ring rounded px-2 py-1 text-[10px] font-semibold"
                                >
                                  Vincular
                                </button>
                                {hasOverride && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      removeAssetOverride(entry.originalName);
                                      reindexPrivateManifest(loadPrivateAssetManifest());
                                      setRefreshTick((t) => t + 1);
                                    }}
                                    className="rounded px-1.5 py-1 text-[10px] text-red-300 hover:underline"
                                  >
                                    Limpar
                                  </button>
                                )}
                                {entry.sourceUrl && (
                                  <a
                                    href={entry.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Abrir ${entry.originalName} na origem`}
                                    className="rounded p-1 hover:bg-white/10"
                                  >
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status, duplicate }: { status: AssetUsageStatus; duplicate: boolean }) {
  if (duplicate) {
    return (
      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
        Duplicado
      </span>
    );
  }
  const map: Record<AssetUsageStatus, { label: string; bg: string; color: string }> = {
    used: { label: 'Em uso', bg: 'rgba(21,122,58,0.22)', color: '#86EFAC' },
    unused: { label: 'Sem uso', bg: 'rgba(148,163,184,0.18)', color: '#CBD5E1' },
    ambiguous: { label: 'Ambíguo', bg: 'rgba(255,197,61,0.2)', color: '#FFC53D' },
    unmatched: { label: 'Sem vínculo', bg: 'rgba(214,102,102,0.2)', color: '#FCA5A5' },
  };
  const cfg = map[status];
  return (
    <span
      className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
      style={{ backgroundColor: cfg.bg, color: cfg.color }}
    >
      {cfg.label}
    </span>
  );
}
