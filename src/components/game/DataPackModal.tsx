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
import { buildPrivateRealBlueprintPack } from '../../data/packs/privateRealCatalog';
import {
  buildSamplePrivateDataPackTemplate,
  clearPrivateDataPack,
  hasCustomUploadedPrivatePack,
  loadPrivateDataPack,
  savePrivateDataPack,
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
  const hasCustom = hasCustomUploadedPrivatePack();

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
    const pack = buildPrivateRealBlueprintPack(region, 2026);
    savePrivateDataPack(pack);
    setActiveDataProfile('private-real');
    onProfileUpdated('private-real');
    setStatusMsg(
      `Base Privada "${pack.name}" ativada (${pack.clubs.length} clubes, ${pack.players.length} atletas nomeados, ${pack.nationalTeams?.length ?? 0} seleções).`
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
    clearPrivateDataPack();
    onProfileUpdated('fictional');
    setValidation(null);
    setParsedPack(null);
    setRawJson('');
    setStatusMsg('Base privada customizada limpa. Saves existentes foram preservados.');
  };

  const handleDownloadTemplate = () => {
    const content = buildSamplePrivateDataPackTemplate();
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-datapack-prancheta.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="datapack-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div
        className="stadium-panel max-h-[92dvh] w-full max-w-3xl overflow-y-auto p-4 sm:p-5"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <DatabaseStackIcon className="h-5 w-5 text-[#6CC4F5]" aria-hidden="true" />
            <h2 id="datapack-modal-title" className="font-display text-lg font-bold uppercase">
              Perfis de Dados, OpenFootball e Notas Derivadas
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fechar gerenciador de dados"
            onClick={onClose}
            className="focus-ring inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[9px] p-1.5 hover:bg-white/10 sm:min-h-0 sm:min-w-0"
          >
            <CloseCrossIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="mt-3 flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
          {(
            [
              ['profiles', 'Perfis e Regiões', WorldLeagueIcon],
              ['json', 'Importar arquivo', ImportFileIcon],
              ['openfootball', 'OpenFootball (.txt)', DocumentFileIcon],
              ['ratings_csv', 'Notas Ponderadas (.csv)', SpreadsheetFileIcon],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-xs font-bold sm:min-h-0 ${
                tab === id
                  ? 'bg-[#6CC4F5] text-[#0B1220]'
                  : 'bg-[#172235] text-[#D9E2EA] border border-[#2C4261]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {tab === 'profiles' && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleSwitchProfile('fictional')}
                className="stadium-panel-alt focus-ring p-3.5 text-left text-xs"
                style={
                  activeProfile === 'fictional'
                    ? { borderColor: 'var(--color-info)', boxShadow: '0 0 0 1px var(--color-info)' }
                    : undefined
                }
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{DATA_PROFILE_LABELS.fictional}</span>
                  {activeProfile === 'fictional' && <CheckCircleIcon className="h-4 w-4 text-[#6CC4F5]" />}
                </div>
                <div className="mt-1 text-[#B8C7D9]">
                  100% fictício e isolado: 56 clubes brasileiros originais e 8 seleções fictícias, sem mistura com dados privados.
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchProfile('private-real')}
                className="stadium-panel-alt focus-ring p-3.5 text-left text-xs"
                style={
                  activeProfile === 'private-real'
                    ? { borderColor: 'var(--color-action)', boxShadow: '0 0 0 1px var(--color-action)' }
                    : undefined
                }
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{DATA_PROFILE_LABELS['private-real']}</span>
                  {activeProfile === 'private-real' && <CheckCircleIcon className="h-4 w-4 text-[#FFC53D]" />}
                </div>
                <div className="mt-1 text-[#B8C7D9]">
                  {existingPrivate.name} · {existingPrivate.clubs.length} clubes · {existingPrivate.players.length} atletas nomeados ({hasCustom ? 'personalizado' : 'catálogo regional'}).
                </div>
              </button>
            </div>

            <div className="stadium-panel-alt p-3.5 text-xs">
              <div className="font-bold text-[#FFC53D] uppercase">
                Ativar Pacote Regional Privado (Uso Pessoal · Notas Derivadas)
              </div>
              <p className="mt-1 text-[#B8C7D9]">
                Selecione o recorte geográfico para a base privada com clubes, atletas atuais, 12 seleções e notas auditáveis:
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    ['brasil', 'Brasil (A + B)', '32 clubes BR'],
                    ['america_sul', 'América do Sul', 'BR e CONMEBOL'],
                    ['europa', 'Europa Elite', '8 potências EU'],
                    ['mundo', 'Mundo Completo', '46 clubes e 12 sel.'],
                  ] as const
                ).map(([rid, label, sub]) => (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => handleActivateRegionalBlueprint(rid)}
                    className={`min-h-[44px] rounded-[9px] border p-2.5 text-left transition ${
                      regionPreset === rid && activeProfile === 'private-real'
                        ? 'border-[#FFC53D] bg-[#FFC53D]/15'
                        : 'border-[#2C4261] bg-[#0B1220] hover:border-[#6CC4F5]'
                    }`}
                  >
                    <div className="font-bold text-white">{label}</div>
                    <div className="text-[11px] text-[#9EB2C9]">{sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {hasCustom && (
              <button
                type="button"
                onClick={handleClearPrivate}
                className="stadium-panel-alt inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] px-3 py-2 text-xs font-semibold text-[#D66666]"
              >
                <TrashBinIcon className="h-3.5 w-3.5" />
                <span>Restaurar base privada padrão (limpar envio)</span>
              </button>
            )}
          </div>
        )}

        {tab === 'json' && (
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-action focus-ring inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[9px] px-3 py-2 font-bold">
                <ImportFileIcon className="h-3.5 w-3.5" />
                <span>Carregar arquivo de dados</span>
                <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="sr-only" />
              </label>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="stadium-panel-alt inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] px-3 py-2 font-semibold"
              >
                <ExportFileIcon className="h-3.5 w-3.5" />
                <span>Baixar modelo</span>
              </button>
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={allowFallback}
                onChange={(e) => {
                  onChangeAllowFallback(e.target.checked);
                  if (rawJson.trim()) inspectJsonText(rawJson, e.target.checked);
                }}
                className="h-4 w-4 accent-[#157A3A]"
              />
              <span>Completar elencos incompletos automaticamente (até 23 atletas)</span>
            </label>
            <textarea
              rows={6}
              value={rawJson}
              onChange={(e) => inspectJsonText(e.target.value)}
              placeholder='{ "id": "minha-base-2026", "name": "Minha Base", "profile": "private-real", "season": 2026, "clubs": [...], "players": [...], "staff": [...], "competitions": [...] }'
              className="stadium-panel-alt w-full p-2.5 text-xs tabular-nums"
            />
            {validation && (
              <div className="stadium-panel-alt space-y-1.5 p-3">
                <div className="flex justify-between tabular-nums">
                  <span>
                    Clubes: <strong>{validation.summary.clubCount}</strong> · Jogadores:{' '}
                    <strong>{validation.summary.namedPlayerCount}</strong>
                  </span>
                  <span style={{ color: validation.valid ? '#4ADE80' : '#D66666' }}>
                    {validation.valid ? 'Válido' : `${validation.errors.length} erro(s)`}
                  </span>
                </div>
                {validation.errors.slice(0, 5).map((err, i) => (
                  <div key={i} className="flex items-start gap-1 text-[#D66666]">
                    <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{err.message}</span>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              disabled={!parsedPack || !validation?.valid}
              onClick={handleImportPack}
              className="btn-confirm min-h-[40px] rounded-[9px] px-4 py-2 font-bold disabled:opacity-45"
            >
              Importar e Ativar Base
            </button>
          </div>
        )}

        {tab === 'openfootball' && (
          <div className="mt-4 space-y-3 text-xs">
            <p className="text-[#B8C7D9]">
              Cole o conteúdo de clubes e elencos no formato <strong>OpenFootball Football.TXT</strong>. Os clubes e atletas serão convertidos em um pacote privado com notas derivadas.
            </p>
            <textarea
              rows={7}
              value={openFootballTxt}
              onChange={(e) => setOpenFootballTxt(e.target.value)}
              placeholder={'= Flamengo\n  1  Agustín Rossi, GK\n  9  Pedro, ST\n= Palmeiras\n  21 Weverton, GK\n  23 Raphael Veiga, AM'}
              className="stadium-panel-alt w-full p-2.5 text-xs tabular-nums"
            />
            <button
              type="button"
              onClick={handleImportOpenFootball}
              className="btn-confirm min-h-[40px] rounded-[9px] px-4 py-2 font-bold"
            >
              Converter e Ativar OpenFootball
            </button>
          </div>
        )}

        {tab === 'ratings_csv' && (
          <div className="mt-4 space-y-3 text-xs">
            <p className="text-[#B8C7D9]">
              Importe sua planilha local de notas ponderadas (<code>playerName,clubShortName,sourceName,rating,weight</code>). O sistema recalcula a nota final com ajustes de idade, posição e contexto.
            </p>
            <textarea
              rows={6}
              value={ratingsCsv}
              onChange={(e) => setRatingsCsv(e.target.value)}
              placeholder={'playerName,clubShortName,sourceName,rating,weight\nPedro,FLA,Planilha Privada 2026,84,0.65\nEstêvão,PAL,Scout Pessoal,82,0.70'}
              className="stadium-panel-alt w-full p-2.5 text-xs tabular-nums"
            />
            <button
              type="button"
              onClick={handleApplyPrivateRatingsCsv}
              className="btn-confirm min-h-[40px] rounded-[9px] px-4 py-2 font-bold"
            >
              Recalcular Notas Derivadas
            </button>
          </div>
        )}

        {statusMsg && (
          <div role="status" className="mt-4 rounded border border-[#6CC4F5]/40 bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#6CC4F5]">
            {statusMsg}
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="stadium-panel-alt focus-ring rounded-[4px] px-4 py-2 text-xs font-semibold"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
