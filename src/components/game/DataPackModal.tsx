import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CloseCrossIcon,
  DatabaseStackIcon,
  DocumentFileIcon,
  ExportFileIcon,
  ImportFileIcon,
  SpreadsheetFileIcon,
  TrashBinIcon,
  WorldLeagueIcon,
} from './PranchetaIcons';
import { computeDerivedRating, parseLocalPrivateRatingsCsv } from '../../data/packs/derivedRatings';
import { parseOpenFootballTxt } from '../../data/packs/openFootballParser';
import {
  buildSamplePrivateDataPackTemplate2027,
  clearPrivateDataPack,
  hasCustomUploadedPrivatePack,
  listAvailablePacksForProfile,
  loadPrivateDataPack,
  savePrivateDataPack,
  setActivePrivateDataPack,
  setActiveDataProfile,
} from '../../data/packs/storage';
import type { DataPack, DataPackValidationResult, DataProfileId } from '../../data/packs/types';
import { validateDataPack } from '../../data/packs/validator';
import { DATA_PROFILE_LABELS } from '../../game/constants';
import type { RegionId } from '../../game/types';

interface DataPackModalProps {
  isOpen: boolean;
  activeProfile: DataProfileId;
  allowFallback: boolean;
  onChangeAllowFallback: (next: boolean) => void;
  onClose: () => void;
  onProfileUpdated: (nextProfile: DataProfileId) => void;
}

type ModalTab = 'profiles' | 'json' | 'openfootball' | 'ratings_csv';

export function DataPackModal({
  isOpen,
  activeProfile,
  allowFallback,
  onChangeAllowFallback,
  onClose,
  onProfileUpdated,
}: DataPackModalProps) {
  const [tab, setTab] = useState<ModalTab>('profiles');
  const [regionPreset, setRegionPreset] = useState<RegionId>('brasil');
  const [rawJson, setRawJson] = useState('');
  const [openFootballTxt, setOpenFootballTxt] = useState('');
  const [ratingsCsv, setRatingsCsv] = useState('');
  const [validation, setValidation] = useState<DataPackValidationResult | null>(null);
  const [parsedPack, setParsedPack] = useState<DataPack | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const existingPrivate = loadPrivateDataPack(regionPreset);
  const privatePacks = listAvailablePacksForProfile('private-real', regionPreset);
  const hasCustom = hasCustomUploadedPrivatePack(existingPrivate.id, existingPrivate.season);

  const inspectJsonText = (text: string, fallbackAllowed = allowFallback) => {
    setRawJson(text);
    setStatusMsg(null);
    if (!text.trim()) {
      setValidation(null);
      setParsedPack(null);
      return;
    }
    try {
      const json = JSON.parse(text) as DataPack;
      const res = validateDataPack(json, { allowIncompleteFallback: fallbackAllowed });
      setValidation(res);
      setParsedPack(json);
    } catch {
      setParsedPack(null);
      setValidation({
        valid: false,
        errors: [
          {
            level: 'error',
            code: 'INVALID_JSON',
            message: 'Texto JSON inválido. Verifique vírgulas, aspas e chaves.',
          },
        ],
        warnings: [],
        summary: {
          profile: 'unknown',
          clubCount: 0,
          namedPlayerCount: 0,
          freeAgentCount: 0,
          staffCount: 0,
          competitionCount: 0,
          clubsNeedingFallback: [],
        },
      });
    }
  };

  const handleActivateRegionalBlueprint = (region: RegionId) => {
    setRegionPreset(region);
    const pack = listAvailablePacksForProfile('private-real', region).find(
      (candidate) =>
        candidate.id === 'private-real-world-2027-brazil-europe-south-america' &&
        candidate.season === 2027
    );
    if (!pack) {
      setStatusMsg('A projeção completa 2027.1 não está disponível para esta região.');
      return;
    }
    setActivePrivateDataPack(pack.id, pack.season);
    setActiveDataProfile('private-real');
    onProfileUpdated('private-real');
    setStatusMsg(
      `Base Privada "${pack.name}" ativada (${pack.clubs.length} clubes, ${pack.competitions.length} competições, ${pack.players.length} atletas, ${pack.nationalTeams?.length ?? 0} seleções).`
    );
  };

  const handleSelectPrivatePack = (pack: DataPack) => {
    setActivePrivateDataPack(pack.id, pack.season);
    setActiveDataProfile('private-real');
    onProfileUpdated('private-real');
    if (pack.region) setRegionPreset(pack.region);
    setStatusMsg(
      `Edição ${pack.season} — "${pack.name}" — selecionada para novas carreiras. Saves existentes foram preservados.`
    );
  };

  const handleImportOpenFootball = () => {
    if (!openFootballTxt.trim()) {
      setStatusMsg('Cole um texto Football.TXT (OpenFootball CC0-1.0) primeiro.');
      return;
    }
    const parsed = parseOpenFootballTxt(openFootballTxt, {
      defaultNationality: 'Brasil',
    });
    if (parsed.teams.length < 2) {
      setStatusMsg('Não foram encontrados clubes suficientes no texto OpenFootball.');
      return;
    }
    const compId = `of-import-${parsed.season}`;
    const clubSlug = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    const clubIdByName = new Map<string, string>();
    const clubs = parsed.teams.map((teamName, idx) => {
      const id = `real-of-${clubSlug(teamName) || idx}`;
      clubIdByName.set(teamName.toLowerCase(), id);
      const shortName = teamName
        .replace(/[^A-Za-zÀ-ÿ]/g, '')
        .slice(0, 3)
        .toUpperCase() || `C${idx + 1}`;
      return {
        id,
        name: teamName,
        shortName,
        city: 'Brasil',
        state: 'BR',
        country: 'Brasil',
        stadium: `Estádio ${teamName}`,
        stadiumCapacity: 32000,
        colors: { primary: '#6CC4F5', secondary: '#172235', accent: '#FFC53D' },
        reputation: 78,
        fanBase: 74,
        budget: 35_000_000,
        competitionId: compId,
        leagueId: compId,
      };
    });
    const players = parsed.players.map((row, idx) => {
      const matchedClubId = row.clubName ? clubIdByName.get(row.clubName.toLowerCase()) ?? null : null;
      const age = row.birthYear ? Math.max(17, Math.min(42, parsed.season - row.birthYear)) : 24;
      const provenance = computeDerivedRating({
        sources: [
          {
            sourceId: 'openfootball-cc0',
            sourceName: 'OpenFootball CC0-1.0',
            rawRating: 75,
            license: 'open-cc0',
          },
        ],
        age,
        position: row.position,
        origin: 'public-openfootball',
      });
      return {
        id: `real-of-pl-${idx}-${clubSlug(row.name)}`,
        name: row.name,
        age,
        nationality: row.nationality,
        position: row.position,
        overall: provenance.finalRating,
        potential: Math.min(95, provenance.finalRating + (age <= 22 ? 5 : 1)),
        clubId: matchedClubId,
        shirtNumber: row.shirtNumber,
        ratingProvenance: provenance,
      };
    });
    const pack: DataPack = {
      id: `openfootball-private-${Date.now()}`,
      name: `${parsed.title} (${clubs.length} clubes)`,
      version: '1.0',
      profile: 'private-real',
      season: parsed.season,
      region: 'mundo',
      source: 'OpenFootball Football.TXT (CC0-1.0)',
      licenseNote: 'Domínio Público CC0-1.0 + ratings derivados localmente',
      competitions: [
        {
          id: compId,
          name: parsed.title,
          shortName: 'OpenFootball',
          type: 'league',
          tier: 1,
          season: parsed.season,
          clubIds: clubs.map((c) => c.id),
        },
      ],
      clubs,
      players,
      staff: [],
    };
    savePrivateDataPack(pack);
    setActiveDataProfile('private-real');
    onProfileUpdated('private-real');
    setStatusMsg(`OpenFootball importado com ${clubs.length} clubes e ${players.length} jogadores.`);
  };

  const handleApplyPrivateRatingsCsv = () => {
    if (!ratingsCsv.trim()) {
      setStatusMsg('Cole linhas CSV no formato: nome,clube,posicao,fonteA,fonteB,idade,nacionalidade');
      return;
    }
    const rows = parseLocalPrivateRatingsCsv(ratingsCsv);
    if (rows.length === 0) {
      setStatusMsg('Nenhuma linha válida encontrada no CSV de ratings privados.');
      return;
    }
    const basePack = loadPrivateDataPack(regionPreset);
    let updatedCount = 0;
    const nextPlayers = basePack.players.map((p) => {
      const club = basePack.clubs.find((c) => c.id === p.clubId);
      const matches = rows.filter(
        (r) =>
          r.name.toLowerCase() === p.name.toLowerCase() &&
          (!r.clubName ||
            !club ||
            club.name.toLowerCase().includes(r.clubName.toLowerCase()) ||
            club.shortName.toLowerCase() === r.clubName.toLowerCase())
      );
      if (matches.length === 0) return p;
      updatedCount++;
      const combinedSources = [
        ...(p.ratingProvenance?.sources ?? []),
        ...matches.flatMap((m) => m.provenance.sources),
      ];
      const derived = computeDerivedRating({
        sources: combinedSources,
        age: p.age,
        position: p.position,
        leagueTier: 1,
        leagueStrength: club?.reputation ?? 78,
        origin: 'private-local',
      });
      return {
        ...p,
        overall: derived.finalRating,
        potential: Math.max(p.potential ?? derived.finalRating, derived.finalRating),
        ratingProvenance: derived,
      };
    });
    savePrivateDataPack({ ...basePack, players: nextPlayers });
    setActiveDataProfile('private-real');
    onProfileUpdated('private-real');
    setStatusMsg(`Ratings privados ponderados aplicados em ${updatedCount} atleta(s) com trilha auditável.`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => inspectJsonText(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  const handleImportPack = () => {
    if (!parsedPack) return;
    const normalizedPack: DataPack = { ...parsedPack, profile: 'private-real' };
    const res = validateDataPack(normalizedPack, { allowIncompleteFallback: allowFallback });
    setValidation(res);
    if (!res.valid) {
      setStatusMsg('Corrija os erros antes de ativar a base privada.');
      return;
    }
    savePrivateDataPack(normalizedPack);
    setActiveDataProfile('private-real');
    onProfileUpdated('private-real');
    setStatusMsg(`Base privada "${normalizedPack.name}" importada e ativada com sucesso.`);
  };

  const handleSwitchProfile = (profile: DataProfileId) => {
    setActiveDataProfile(profile);
    onProfileUpdated(profile);
    setStatusMsg(`Perfil ativo alterado para: ${DATA_PROFILE_LABELS[profile]}.`);
  };

  const handleClearPrivate = () => {
    clearPrivateDataPack(existingPrivate.id, existingPrivate.season);
    onProfileUpdated('fictional');
    setValidation(null);
    setParsedPack(null);
    setRawJson('');
    setStatusMsg('Base privada customizada limpa. Saves existentes foram preservados.');
  };

  const handleDownloadTemplate = () => {
    const content = buildSamplePrivateDataPackTemplate2027();
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-datapack-prancheta-2027.1.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return createPortal(
    (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="datapack-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-[3px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="newsprint-frontpage game-scrollbar max-h-[92dvh] w-full max-w-[780px] overflow-y-auto rounded-none border-2 border-[#1A1A1A] px-5 py-5 text-[#1A1A1A] sm:px-7 sm:py-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho + Filete Duplo */}
        <div className="newsprint-double-rule mb-5 flex items-start justify-between gap-4 pb-3.5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
              <DatabaseStackIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>BASE DE DADOS · IMPORTAÇÃO</span>
            </span>
            <h2
              id="datapack-modal-title"
              className="font-display mt-0.5 text-xl font-extrabold uppercase leading-tight tracking-[-0.02em] text-[#1A1A1A] sm:text-2xl"
            >
              PERFIS DE DADOS, OPENFOOTBALL E NOTAS DERIVADAS
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fechar gerenciador de dados"
            onClick={onClose}
            className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-[#1A1A1A] bg-transparent text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
          >
            <CloseCrossIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* 4 Abas Retangulares */}
        <div
          role="tablist"
          aria-label="Abas de base de dados"
          className="flex flex-wrap gap-1.5 border-b border-[#1A1A1A]/25 pb-4"
        >
          {(
            [
              ['profiles', 'Perfis e Regiões', WorldLeagueIcon],
              ['json', 'Importar arquivo', ImportFileIcon],
              ['openfootball', 'OpenFootball (.txt)', DocumentFileIcon],
              ['ratings_csv', 'Notas Ponderadas (.csv)', SpreadsheetFileIcon],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`focus-ring inline-flex min-h-[36px] items-center gap-1.5 rounded-none border border-[#1A1A1A] px-3 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#1A1A1A] text-[#E8DFCE]'
                    : 'bg-[#F4EFE6] text-[#1A1A1A] hover:bg-[#DFD3C0]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* ABA 1: Perfis e Regiões */}
        {tab === 'profiles' && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={activeProfile === 'fictional'}
                onClick={() => handleSwitchProfile('fictional')}
                className={`focus-ring rounded-none border p-4 text-left text-xs transition-colors ${
                  activeProfile === 'fictional'
                    ? 'border-[#1A1A1A] bg-[#DFD3C0]/85 ring-1 ring-[#1A1A1A]'
                    : 'border-[#1A1A1A]/35 bg-[#F4EFE6]/60 hover:border-[#1A1A1A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-bold text-[#1A1A1A]">
                  <span className="font-display text-sm font-extrabold uppercase">
                    {DATA_PROFILE_LABELS.fictional}
                  </span>
                  {activeProfile === 'fictional' && (
                    <CheckCircleIcon className="h-4 w-4 shrink-0 text-[#C0392B]" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-1.5 leading-relaxed text-[#1A1A1A]/75">
                  Edição 2027.1: Brasil (118 clubes), América do Sul (56), Europa Elite (96) ou
                  Mundo Completo (250), em recortes separados para novas carreiras.
                </p>
              </button>

              <button
                type="button"
                aria-pressed={activeProfile === 'private-real'}
                onClick={() => handleSwitchProfile('private-real')}
                className={`focus-ring rounded-none border p-4 text-left text-xs transition-colors ${
                  activeProfile === 'private-real'
                    ? 'border-[#1A1A1A] bg-[#DFD3C0]/85 ring-1 ring-[#1A1A1A]'
                    : 'border-[#1A1A1A]/35 bg-[#F4EFE6]/60 hover:border-[#1A1A1A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-bold text-[#1A1A1A]">
                  <span className="font-display text-sm font-extrabold uppercase">
                    {DATA_PROFILE_LABELS['private-real']}
                  </span>
                  {activeProfile === 'private-real' && (
                    <CheckCircleIcon className="h-4 w-4 shrink-0 text-[#C0392B]" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-1.5 leading-relaxed text-[#1A1A1A]/75 tabular-nums">
                  {existingPrivate.name} · {existingPrivate.clubs.length} clubes ·{' '}
                  {existingPrivate.players.length} atletas nomeados (
                  {hasCustom ? 'personalizado' : 'catálogo regional'}).
                </p>
              </button>
            </div>

            <div className="border border-[#1A1A1A]/35 bg-[#F4EFE6]/55 p-4 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C0392B]">
                ATIVAR PACOTE REGIONAL PRIVADO (USO PESSOAL · NOTAS DERIVADAS)
              </div>
              <p className="mt-1.5 leading-relaxed text-[#1A1A1A]/80">
                Selecione o recorte geográfico para a base privada com clubes, atletas atuais, 12
                seleções e notas auditáveis:
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    ['brasil', 'Brasil (Séries A–D)', '118 clubes · 4 competições'],
                    ['america_sul', 'América do Sul', '56 clubes · 3 competições'],
                    ['europa', 'Europa Elite', '96 clubes · 5 competições'],
                    ['mundo', 'Mundo Completo', '250 clubes · 11 competições'],
                  ] as const
                ).map(([rid, label, sub]) => {
                  const selected = regionPreset === rid && activeProfile === 'private-real';
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => handleActivateRegionalBlueprint(rid)}
                      className={`focus-ring min-h-[48px] rounded-none border p-2.5 text-left transition-colors ${
                        selected
                          ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                          : 'border-[#1A1A1A]/40 bg-[#E8DFCE]/65 text-[#1A1A1A] hover:border-[#1A1A1A] hover:bg-[#DFD3C0]'
                      }`}
                    >
                      <div className="font-bold">{label}</div>
                      <div
                        className={`mt-0.5 text-[11px] tabular-nums ${
                          selected ? 'text-[#E8DFCE]/75' : 'text-[#1A1A1A]/65'
                        }`}
                      >
                        {sub}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 border-t border-[#1A1A1A]/20 pt-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]">
                  EDIÇÕES DISPONÍVEIS · NOVAS CARREIRAS
                </div>
                <p className="mt-1 leading-relaxed text-[#1A1A1A]/70">
                  Cada carreira mantém sua própria base. Importar ou selecionar outra edição não altera saves existentes.
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {privatePacks.map((pack) => {
                    const selected =
                      activeProfile === 'private-real' &&
                      existingPrivate.id === pack.id &&
                      existingPrivate.season === pack.season;
                    return (
                      <button
                        key={`${pack.id}:${pack.season}`}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleSelectPrivatePack(pack)}
                        className={`focus-ring min-h-[48px] rounded-none border p-2.5 text-left transition-colors ${
                          selected
                            ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                            : 'border-[#1A1A1A]/40 bg-[#E8DFCE]/65 text-[#1A1A1A] hover:border-[#1A1A1A] hover:bg-[#DFD3C0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-bold">
                          <span>Temporada {pack.season}</span>
                          {selected && <span className="text-[10px] uppercase tracking-wider">Ativa</span>}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] opacity-75">
                          {pack.name} · {pack.clubs.length} clubes
                        </div>
                      </button>
                    );
                  })}
                  {!privatePacks.some((pack) => pack.season === 2027) && (
                    <div
                      aria-disabled="true"
                      className="min-h-[48px] border border-dashed border-[#1A1A1A]/35 bg-[#F4EFE6]/45 p-2.5 text-[11px] text-[#1A1A1A]/70"
                    >
                      <div className="font-bold">Temporada 2027.1 · indisponível</div>
                      <div className="mt-0.5 leading-relaxed">
                        A base regional 2027.1 não está disponível nesta instalação. Saves existentes permanecem preservados.
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ABA 2: Importar arquivo JSON */}
        {tab === 'json' && (
          <div className="mt-4 space-y-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <label className="focus-ring inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-none bg-[#1A1A1A] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-[#E8DFCE] transition-colors hover:bg-[#C0392B]">
                <ImportFileIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Carregar arquivo de dados</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-none border border-[#1A1A1A] bg-[#F4EFE6] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
              >
                <ExportFileIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Baixar modelo</span>
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-[#1A1A1A]">
              <input
                type="checkbox"
                checked={allowFallback}
                onChange={(e) => {
                  onChangeAllowFallback(e.target.checked);
                  if (rawJson.trim()) inspectJsonText(rawJson, e.target.checked);
                }}
                className="newsprint-checkbox focus-ring"
              />
              <span className="font-medium">
                Completar elencos incompletos automaticamente (até 23 atletas)
              </span>
            </label>

            <textarea
              rows={7}
              value={rawJson}
              onChange={(e) => inspectJsonText(e.target.value)}
              placeholder='{ "id": "minha-base-2026", "name": "Minha Base", "profile": "private-real", "season": 2026, "clubs": [...], "players": [...], "staff": [...], "competitions": [...] }'
              className="focus-ring w-full rounded-none border border-[#1A1A1A] bg-[#F4EFE6] p-3 text-xs leading-relaxed tracking-[0.01em] text-[#1A1A1A] tabular-nums placeholder:text-[#1A1A1A]/45"
            />

            {validation && (
              <div className="space-y-1.5 border border-[#1A1A1A] bg-[#E0D5C1] p-3 text-[#1A1A1A]">
                <div className="flex justify-between tabular-nums">
                  <span>
                    Clubes: <strong>{validation.summary.clubCount}</strong> · Jogadores:{' '}
                    <strong>{validation.summary.namedPlayerCount}</strong>
                  </span>
                  <span
                    className="font-bold uppercase tracking-wider"
                    style={{ color: validation.valid ? '#157A3A' : '#C0392B' }}
                  >
                    {validation.valid ? 'Válido' : `${validation.errors.length} erro(s)`}
                  </span>
                </div>
                {validation.errors.slice(0, 5).map((err, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-[#C0392B]">
                    <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{err.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ABA 3: OpenFootball (.txt) */}
        {tab === 'openfootball' && (
          <div className="mt-4 space-y-3 text-xs">
            <p className="leading-relaxed text-[#1A1A1A]/85">
              Cole o conteúdo de clubes e elencos no formato{' '}
              <strong className="font-bold text-[#1A1A1A]">OpenFootball Football.TXT</strong>. Os
              clubes e atletas serão convertidos em um pacote privado com notas derivadas.
            </p>
            <textarea
              rows={8}
              value={openFootballTxt}
              onChange={(e) => setOpenFootballTxt(e.target.value)}
              placeholder={'= Rubro-Negro Carioca\n  1  Rafael Mendes, GK\n  9  Lucas Rocha, ST\n= Alviverde Paulista\n  21 Marcos Silva, GK\n  23 Gabriel Costa, AM'}
              className="focus-ring w-full rounded-none border border-[#1A1A1A] bg-[#F4EFE6] p-3 text-xs leading-relaxed tracking-[0.01em] text-[#1A1A1A] tabular-nums placeholder:text-[#1A1A1A]/45"
            />
          </div>
        )}

        {/* ABA 4: Notas Ponderadas (.csv) */}
        {tab === 'ratings_csv' && (
          <div className="mt-4 space-y-3 text-xs">
            <p className="leading-relaxed text-[#1A1A1A]/85">
              Importe sua planilha local de notas ponderadas (
              <span className="font-semibold text-[#1A1A1A]">
                playerName,clubShortName,sourceName,rating,weight
              </span>
              ). O sistema recalcula a nota final com ajustes de idade, posição e contexto.
            </p>
            <textarea
              rows={7}
              value={ratingsCsv}
              onChange={(e) => setRatingsCsv(e.target.value)}
              placeholder={'playerName,clubShortName,sourceName,rating,weight\nPedro,FLA,Planilha Privada 2026,84,0.65\nEstêvão,PAL,Olheiro Pessoal,82,0.70'}
              className="focus-ring w-full rounded-none border border-[#1A1A1A] bg-[#F4EFE6] p-3 text-xs leading-relaxed tracking-[0.01em] text-[#1A1A1A] tabular-nums placeholder:text-[#1A1A1A]/45"
            />
          </div>
        )}

        {/* Aviso de Estado Editorial */}
        {statusMsg && (
          <div
            role="status"
            className="mt-4 border border-[#1A1A1A] border-l-[3px] border-l-[#C0392B] bg-[#E0D5C1] px-3.5 py-2.5 text-xs font-semibold text-[#1A1A1A]"
          >
            {statusMsg}
          </div>
        )}

        {/* Rodapé de Ações separado por filete fino 1px */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#1A1A1A]/25 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'openfootball' && (
              <button
                type="button"
                onClick={handleImportOpenFootball}
                className="focus-ring min-h-[38px] rounded-none bg-[#1A1A1A] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#E8DFCE] transition-colors hover:bg-[#C0392B]"
              >
                CONVERTER E ATIVAR OPENFOOTBALL
              </button>
            )}
            {tab === 'json' && (
              <button
                type="button"
                disabled={!parsedPack || !validation?.valid}
                onClick={handleImportPack}
                className="focus-ring min-h-[38px] rounded-none bg-[#1A1A1A] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#E8DFCE] transition-colors hover:bg-[#C0392B] disabled:cursor-not-allowed disabled:opacity-45"
              >
                IMPORTAR E ATIVAR BASE
              </button>
            )}
            {tab === 'ratings_csv' && (
              <button
                type="button"
                onClick={handleApplyPrivateRatingsCsv}
                className="focus-ring min-h-[38px] rounded-none bg-[#1A1A1A] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#E8DFCE] transition-colors hover:bg-[#C0392B]"
              >
                RECALCULAR NOTAS DERIVADAS
              </button>
            )}
            {tab === 'profiles' && hasCustom && (
              <button
                type="button"
                onClick={handleClearPrivate}
                className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-none border border-[#C0392B] bg-transparent px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-[#C0392B] transition-colors hover:bg-[#C0392B] hover:text-[#E8DFCE]"
              >
                <TrashBinIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remover edição privada selecionada</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="focus-ring min-h-[38px] rounded-none border border-[#1A1A1A] bg-transparent px-4 py-2 text-xs font-bold text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
    ),
    document.body,
  );
}
