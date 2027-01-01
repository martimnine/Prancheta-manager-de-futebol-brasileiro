import { useEffect, useMemo, useRef, useState } from 'react';
import { isWebGLAvailable } from './PressConference3DStage';
import { StadiumScene } from '../../stadium/StadiumScene';
import type { StadiumViewMode } from '../../stadium/dimensions';
import { getMaquetteStage, type MaquetteStageId } from '../../stadium/maquetteStages';
import {
  mapStadiumLevelToMaquetteStage,
  resolveClubStadiumProfile,
} from '../../stadium/resolveClubStadiumProfile';
import type { TurfType } from '../../stadium/clubs';

export type StadiumArchetypeId =
  | 'oval_classico'
  | 'caldeirao'
  | 'arena_moderna'
  | 'olimpico_arcos'
  | 'raiz_municipal';

export interface StadiumArchetypeMeta {
  id: StadiumArchetypeId;
  label: string;
  tagline: string;
}

const ARCHETYPE_CATALOG: Record<StadiumArchetypeId, StadiumArchetypeMeta> = {
  oval_classico: {
    id: 'oval_classico',
    label: 'Anel Oval Clássico',
    tagline: 'Arquibancada contínua em anel e marquise curva tradicional.',
  },
  caldeirao: {
    id: 'caldeirao',
    label: 'Caldeirão Retangular',
    tagline: 'Arquibancadas coladas ao gramado com pressão máxima na linha lateral.',
  },
  arena_moderna: {
    id: 'arena_moderna',
    label: 'Arena Moderna',
    tagline: 'Fachada geométrica iluminada, cobertura inclinada e telões nos topos.',
  },
  olimpico_arcos: {
    id: 'olimpico_arcos',
    label: 'Olímpico com Arcos',
    tagline: 'Silhueta monumental marcada por grandes arcos metálicos externos.',
  },
  raiz_municipal: {
    id: 'raiz_municipal',
    label: 'Estádio Raiz',
    tagline: 'Arquibancada central histórica com torres de refletores clássicas.',
  },
};

export const STADIUM_LEVEL_MILESTONES: ReadonlyArray<{
  level: 1 | 2 | 3 | 4 | 5;
  title: string;
  summary: string;
}> = [
  { level: 1, title: 'Nível 1 · Raiz', summary: 'Arquibancada central, alambrado e 4 torres de refletor' },
  { level: 2, title: 'Nível 2 · Consolidado', summary: '4 setores completos e cadeiras nas cores do clube' },
  { level: 3, title: 'Nível 3 · Cobertura', summary: 'Marquise metálica lateral e faixa LED perimetral' },
  { level: 4, title: 'Nível 4 · Série A', summary: '2º anel superior, cobertura total e 2 telões LED' },
  { level: 5, title: 'Nível 5 · Templo', summary: 'Camarotes VIP dourados, fachada LED e esplanada iluminada' },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function resolveStadiumArchetype(params: {
  clubId: string;
  clubName: string;
  stadiumName: string;
  stadiumCapacity: number;
  tier?: string;
}): StadiumArchetypeMeta {
  const hay = `${params.clubId} ${params.clubName} ${params.stadiumName}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (
    hay.includes('nilton santos') ||
    hay.includes('engenhao') ||
    hay.includes('olimpic') ||
    hay.includes('wembley') ||
    hay.includes('castelao')
  ) {
    return ARCHETYPE_CATALOG.olimpico_arcos;
  }

  if (
    hay.includes('maracana') ||
    hay.includes('morumbi') ||
    hay.includes('mineirao') ||
    hay.includes('beira-rio') ||
    hay.includes('beira rio') ||
    hay.includes('fonte nova') ||
    hay.includes('mane garrincha') ||
    hay.includes('serra dourada') ||
    hay.includes('bernabeu') ||
    hay.includes('camp nou') ||
    hay.includes('san siro') ||
    hay.includes('monumental')
  ) {
    return ARCHETYPE_CATALOG.oval_classico;
  }

  if (
    hay.includes('allianz') ||
    hay.includes('neo quimica') ||
    hay.includes('itaquera') ||
    hay.includes('arena mrv') ||
    hay.includes('arena do gremio') ||
    hay.includes('arena pantanal') ||
    hay.includes('emirates') ||
    hay.includes('etihad') ||
    hay.includes('arena ')
  ) {
    return ARCHETYPE_CATALOG.arena_moderna;
  }

  if (
    hay.includes('vila belmiro') ||
    hay.includes('sao januario') ||
    hay.includes('baixada') ||
    hay.includes('couto pereira') ||
    hay.includes('ilha do retiro') ||
    hay.includes('aflitos') ||
    hay.includes('bombonera') ||
    hay.includes('anfield') ||
    hay.includes('caldeirao')
  ) {
    return ARCHETYPE_CATALOG.caldeirao;
  }

  if (params.stadiumCapacity < 22000 || params.tier === 'pequeno' || params.tier === 'base') {
    return ARCHETYPE_CATALOG.raiz_municipal;
  }

  const pool: StadiumArchetypeId[] =
    params.stadiumCapacity >= 45000
      ? ['oval_classico', 'arena_moderna', 'olimpico_arcos']
      : ['caldeirao', 'arena_moderna', 'oval_classico'];
  const picked = pool[hashString(`${params.clubId}:${params.stadiumName}`) % pool.length];
  return ARCHETYPE_CATALOG[picked];
}

type PreviewCameraMode = Extract<StadiumViewMode, 'maquette' | 'interior' | 'exterior'>;

const CAMERA_MODE_TABS: ReadonlyArray<{ id: PreviewCameraMode; label: string }> = [
  { id: 'maquette', label: 'Maquete (Evolução)' },
  { id: 'interior', label: 'Vista de Jogo (Gramado)' },
  { id: 'exterior', label: 'Exterior 360°' },
];

const MAQUETTE_STAGE_OPTIONS: ReadonlyArray<{ id: MaquetteStageId; label: string }> = [
  { id: 'level-1-2', label: 'Nível 1–2 (Obra)' },
  { id: 'level-3', label: 'Nível 3 (Cobertura)' },
  { id: 'level-4', label: 'Nível 4 (Refletores)' },
  { id: 'level-5', label: 'Nível 5 (Concluído)' },
  { id: 'naming-rights', label: 'Naming Rights' },
];

const TURF_LABELS: Record<TurfType, string> = {
  natural: 'Gramado Natural',
  hybrid: 'Gramado Híbrido',
  synthetic: 'Gramado Sintético',
};

export interface Stadium3DPreviewProps {
  clubId: string;
  clubName: string;
  clubShortName: string;
  stadiumName: string;
  displayStadiumName: string;
  stadiumCapacity: number;
  stadiumLevel: number;
  clubPrimary: string;
  clubSecondary: string;
  tier?: string;
  hasNamingRights?: boolean;
  underConstruction?: boolean;
  workRemainingDays?: number;
  workDurationDays?: number;
  hasLegendBust?: boolean;
  economyMode?: boolean;
  reduceMotion?: boolean;
  nextUpgradeCostLabel?: string | null;
  canAffordUpgrade?: boolean;
  onUpgradeStadium?: () => void;
}

export function Stadium3DPreview({
  clubId,
  clubName,
  clubShortName,
  stadiumName,
  displayStadiumName,
  stadiumCapacity,
  stadiumLevel,
  clubPrimary,
  clubSecondary,
  tier,
  hasNamingRights = false,
  underConstruction = false,
  workRemainingDays = 0,
  workDurationDays = 14,
  hasLegendBust = false,
  economyMode = false,
  nextUpgradeCostLabel,
  canAffordUpgrade = false,
  onUpgradeStadium,
}: Stadium3DPreviewProps) {
  const safeCurrentLevel = Math.max(1, Math.min(5, Math.round(stadiumLevel))) as 1 | 2 | 3 | 4 | 5;
  const currentStage = useMemo(
    () => mapStadiumLevelToMaquetteStage(safeCurrentLevel, hasNamingRights),
    [safeCurrentLevel, hasNamingRights],
  );

  const viewMode: PreviewCameraMode = 'maquette';
  const [selectedStage, setSelectedStage] = useState<MaquetteStageId>(currentStage);
  const [webglFailed, setWebglFailed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [manualLoad3D, setManualLoad3D] = useState(!economyMode);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<StadiumScene | null>(null);

  useEffect(() => {
    setSelectedStage(currentStage);
  }, [currentStage, clubId]);

  const profile = useMemo(
    () =>
      resolveClubStadiumProfile({
        clubId,
        clubName,
        clubShortName,
        stadiumName,
        stadiumCapacity,
        clubPrimary,
        clubSecondary,
      }),
    [clubId, clubName, clubShortName, stadiumName, stadiumCapacity, clubPrimary, clubSecondary],
  );

  const archetype = useMemo(
    () =>
      resolveStadiumArchetype({
        clubId,
        clubName,
        stadiumName,
        stadiumCapacity,
        tier,
      }),
    [clubId, clubName, stadiumName, stadiumCapacity, tier],
  );

  const activeStageSpec = useMemo(() => getMaquetteStage(selectedStage), [selectedStage]);
  const isInspectingOtherStage = selectedStage !== currentStage;
  const turfLabel = TURF_LABELS[profile.pitch.turfType] ?? 'Gramado Natural';
  const workProgressPct =
    underConstruction && workDurationDays > 0
      ? Math.max(
          5,
          Math.min(98, Math.round(((workDurationDays - workRemainingDays) / workDurationDays) * 100)),
        )
      : 0;

  // Mount StadiumScene once per active 3D viewport session
  useEffect(() => {
    if (!manualLoad3D) return;
    const container = containerRef.current;
    if (!container) return;

    if (!isWebGLAvailable()) {
      setWebglFailed(true);
      return;
    }

    let instance: StadiumScene;
    try {
      instance = new StadiumScene(container, {
        initialProfile: profile,
        initialViewMode: viewMode,
        initialMaquetteStage: selectedStage,
        initialNamingRightsLabel: hasNamingRights ? displayStadiumName : undefined,
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    sceneRef.current = instance;
    setWebglFailed(false);
    setContextLost(false);

    return () => {
      instance.dispose();
      if (sceneRef.current === instance) {
        sceneRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manualLoad3D]);

  // Sync club stadium profile without remounting WebGL
  useEffect(() => {
    sceneRef.current?.loadStadium(profile);
  }, [profile]);

  // Sync camera view mode without remounting WebGL
  useEffect(() => {
    sceneRef.current?.setViewMode(viewMode);
  }, [viewMode]);

  // Sync maquette evolution stage without remounting WebGL
  useEffect(() => {
    sceneRef.current?.setMaquetteStage(selectedStage);
  }, [selectedStage]);

  // Sync active Naming Rights signage onto the 3D LED facade without remounting WebGL
  useEffect(() => {
    sceneRef.current?.setNamingRightsLabel(hasNamingRights ? displayStadiumName : undefined);
  }, [hasNamingRights, displayStadiumName]);

  return (
    <section
      aria-label="Maquete 3D do Estádio"
      className="p-surface overflow-hidden rounded-[4px] border border-white/[0.08] bg-[#121614]"
    >
      {/* Barra superior editorial: Identidade + Modos de Câmera */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] bg-[#151917] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="h-3.5 w-1 shrink-0"
            style={{ backgroundColor: profile.primaryHex }}
            aria-hidden
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display truncate text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                {displayStadiumName}
              </h3>
              <span className="rounded-[2px] border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] tabular-nums text-[#E5B869]">
                Nível {safeCurrentLevel}/5
              </span>
              {underConstruction && (
                <span className="rounded-[2px] border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#FDE68A]">
                  Em obra · {workRemainingDays}d
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#9EA6A0]">
              {profile.architectureNote}
            </p>
          </div>
        </div>

        {/* Selo discreto da Maquete de Evolução (Vista de Jogo e Exterior 360° ficam na Partida) */}
        <div className="flex items-center gap-2">
          <span className="rounded-[2px] border border-[#2EA043]/45 bg-[#2EA043]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#4ADE80]">
            Maquete de Evolução
          </span>
        </div>
      </div>

      {/* Viewport 3D Principal */}
      <div className="relative overflow-hidden bg-[#070B11]">
        {!manualLoad3D ? (
          <div className="flex h-[380px] flex-col items-center justify-center gap-3 bg-[#101412] p-6 text-center sm:h-[440px]">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
              {archetype.label} · {turfLabel}
            </span>
            <div className="font-display text-2xl font-extrabold uppercase text-white">
              {displayStadiumName}
            </div>
            <p className="max-w-sm text-xs text-[#9EA6A0]">
              Modo econômico ativo. Carregue a maquete 3D interativa sob demanda para inspecionar as fases de obra, o gramado e o exterior 360°.
            </p>
            <button
              type="button"
              onClick={() => setManualLoad3D(true)}
              className="focus-ring rounded-[2px] border border-[#2EA043]/60 bg-[#2EA043]/20 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#4ADE80] transition-colors hover:bg-[#2EA043] hover:text-white"
            >
              Carregar Maquete 3D
            </button>
          </div>
        ) : webglFailed ? (
          <div className="flex h-[380px] flex-col items-center justify-center gap-2 bg-[#101412] p-6 text-center sm:h-[440px]">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
              {archetype.label} · {turfLabel}
            </span>
            <div className="font-display text-2xl font-extrabold uppercase text-white">
              {displayStadiumName}
            </div>
            <p className="max-w-md text-xs text-[#9EA6A0]">
              {profile.architectureNote}
            </p>
            <span className="text-xs tabular-nums text-[#CBD5E1]">
              Nível {safeCurrentLevel}/5 · {stadiumCapacity.toLocaleString('pt-BR')} lugares
            </span>
          </div>
        ) : (
          <div className="relative h-[380px] w-full overflow-hidden sm:h-[440px]">
            <div
              ref={containerRef}
              role="img"
              aria-label={`Visualização 3D do estádio ${displayStadiumName}, nível ${safeCurrentLevel} de 5`}
              className="h-full w-full cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
            />

            {/* Controles discretos sobrepostos no canto superior */}
            <div className="pointer-events-none absolute top-2.5 right-2.5 left-2.5 z-10 flex items-center justify-between gap-2">
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-[2px] border border-white/[0.12] bg-[#101418]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#D7DEE4] backdrop-blur-sm">
                <span>
                  {viewMode === 'maquette'
                    ? `${activeStageSpec.label} · ${activeStageSpec.subtitle}`
                    : viewMode === 'interior'
                      ? `Gramado · ${turfLabel}`
                      : `Exterior 360° · ${profile.city}`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => sceneRef.current?.resetCamera()}
                className="pointer-events-auto focus-ring rounded-[2px] border border-white/[0.14] bg-[#101418]/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E5B869] backdrop-blur-sm transition-colors hover:border-[#E5B869]/60 hover:text-white"
                title="Voltar câmera ao enquadramento padrão (tecla R)"
              >
                Resetar Câmera
              </button>
            </div>

            {/* Aviso discreto caso contexto WebGL seja perdido temporariamente */}
            {contextLost && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B0F14]/85 p-4 text-center">
                <span className="rounded-[2px] border border-[#F59E0B]/40 bg-[#171B18] px-3 py-2 text-xs font-semibold text-[#FDE68A]">
                  Restaurando contexto gráfico 3D...
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Seletor das 5 Fases de Evolução (visível no modo Maquete) */}
      {viewMode === 'maquette' && (
        <div className="border-t border-white/[0.08] bg-[#141816] px-3.5 py-2.5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <span className="font-bold uppercase tracking-[0.12em] text-white/60">
              Fases de Evolução da Maquete
            </span>
            <span className="text-[#9EA6A0]">
              {isInspectingOtherStage
                ? 'Inspecionando projeção arquitetônica · arraste para girar'
                : 'Estágio atual do clube · clique nas fases para projetar futuras reformas'}
            </span>
          </div>

          <div
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-5"
            role="group"
            aria-label="Fases de evolução da maquete"
          >
            {MAQUETTE_STAGE_OPTIONS.map((stage) => {
              const isSelected = selectedStage === stage.id;
              const isCurrent = currentStage === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setSelectedStage(stage.id)}
                  className={`focus-ring flex items-center justify-between gap-1.5 rounded-[2px] border px-2.5 py-1.5 text-left text-[11px] font-bold transition-colors ${
                    isSelected
                      ? 'border-[#E5B869] bg-[#E5B869]/18 text-[#FFF5D6]'
                      : isCurrent
                        ? 'border-[#2EA043]/50 bg-[#2EA043]/14 text-[#86EFAC] hover:border-[#2EA043]'
                        : 'border-white/[0.08] bg-white/[0.03] text-[#9EA6A0] hover:border-white/25 hover:text-white'
                  }`}
                >
                  <span className="truncate">{stage.label}</span>
                  {isCurrent && (
                    <span className="shrink-0 rounded-[2px] bg-[#2EA043]/25 px-1 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#4ADE80]">
                      Atual
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* HUD Discreto de Informações do Estádio + Obra + CTA Ampliar Estádio */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#171B18] px-3.5 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-white/45">
              Capacidade
            </span>
            <div className="font-bold tabular-nums text-white">
              {stadiumCapacity.toLocaleString('pt-BR')} lugares
            </div>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-white/45">
              Gramado
            </span>
            <div className="font-semibold text-[#D7DEE4]">{turfLabel}</div>
          </div>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-white/45">
              Arquitetura
            </span>
            <div className="font-semibold text-[#D7DEE4]">{archetype.label}</div>
          </div>

          {hasNamingRights && (
            <span className="rounded-[2px] border border-[#E5B869]/35 bg-[#E5B869]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
              Naming Rights Ativo
            </span>
          )}

          {hasLegendBust && (
            <span className="rounded-[2px] border border-[#6CC4F5]/35 bg-[#6CC4F5]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#93C5FD]">
              Busto da Lenda na Esplanada
            </span>
          )}
        </div>

        {/* Status de Obra ou Botão Ampliar Estádio */}
        <div className="flex flex-wrap items-center gap-2.5">
          {underConstruction ? (
            <div className="min-w-[210px] rounded-[2px] border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3 py-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-3 font-bold tabular-nums text-[#FDE68A]">
                <span>Obra em andamento · {workRemainingDays}d</span>
                <span>{workProgressPct}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden bg-black/40">
                <div
                  className="h-full bg-[#F59E0B] transition-all"
                  style={{ width: `${workProgressPct}%` }}
                />
              </div>
            </div>
          ) : onUpgradeStadium && nextUpgradeCostLabel && safeCurrentLevel < 5 ? (
            <button
              type="button"
              disabled={!canAffordUpgrade}
              onClick={onUpgradeStadium}
              className="focus-ring rounded-[2px] bg-[#E5B869] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#111412] transition-colors hover:bg-[#F5C451] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Ampliar Estádio ({nextUpgradeCostLabel})
            </button>
          ) : safeCurrentLevel >= 5 ? (
            <span className="rounded-[2px] border border-[#2EA043]/35 bg-[#2EA043]/12 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#4ADE80]">
              Nível Máximo Concluído
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
