import React, { Suspense, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Database,
  Filter,
  Flag,
  Globe,
  RefreshCw,
  Search,
  Shield,
  Shuffle,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { buildPrivateRealBlueprintPack, NATIONAL_TEAM_SEEDS } from '../../data/packs/privateRealCatalog';
import type { DataPack, DataProfileId } from '../../data/packs/types';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../../data/seed/clubs';
import { DATA_PROFILE_LABELS, GAME_TITLE } from '../../game/constants';
import { FICTIONAL_NATIONAL_TEAM_SEEDS } from '../../game/nationalTeamsEngine';
import { formatCurrencyShortBRL } from '../../game/simulationLoop';
import type { CareerMode, CoachAppearance, CoachProfile, RegionId } from '../../game/types';
import { ClubCrest } from './ClubCrest';
import { StadiumBackdrop } from './StadiumBackdrop';

const LazyCoach3DPreview = React.lazy(() =>
  import('./Coach3DPreview').then((m) => ({ default: m.Coach3DPreview }))
);

export type WizardStepId =
  | 'profile'
  | 'career_type'
  | 'country'
  | 'league'
  | 'club'
  | 'coach'
  | 'summary';

interface NewGameWizardProps {
  step: WizardStepId;
  careerMode: CareerMode;
  regionId: RegionId;
  selectedLeagueId: string;
  selectedClubId: string;
  selectedNationalTeamId: string;
  coachDraft: CoachProfile;
  activeDataProfile: DataProfileId;
  activeDataPack: DataPack | null;
  onChangeProfile: (profile: DataProfileId) => void;
  onChangeCareerMode: (mode: CareerMode) => void;
  onChangeRegion: (region: RegionId) => void;
  onOpenDataPacks: () => void;
  onOpenAssetLibrary?: () => void;
  onSelectLeague: (leagueId: string) => void;
  onSelectClub: (clubId: string) => void;
  onSelectNationalTeam: (teamId: string) => void;
  onChangeCoach: (coach: CoachProfile) => void;
  onBack: () => void;
  onNextStep: () => void;
  onConfirmCareer: () => void;
}

type ClubQuickFilter = 'all' | 'easy' | 'hard' | 'youth' | 'crisis' | 'promoted';
type CoachCreatorTab = 'rosto' | 'cabelo' | 'acessorios' | 'traje';

export const DEFAULT_COACH_APPEARANCE: CoachAppearance = {
  skinTone: 1,
  faceShape: 'oval',
  hairStyle: 'curto',
  hairColor: '#181B22',
  beardStyle: 'curta',
  eyeStyle: 'normal',
  eyeColor: '#2E1D14',
  mouthStyle: 'confiante',
  bodyType: 'medio',
  outfit: 'agasalho',
  faceWidth: 1.0,
  headHeight: 1.0,
  shoulderWidth: 1.0,
  glasses: 'nenhum',
  tattooStyle: 'nenhuma',
  outfitColor: undefined,
  accentColor: undefined,
};

const SKIN_TONE_SWATCHES = [
  { id: 0, label: 'Muito clara', hex: '#F1C6A6' },
  { id: 1, label: 'Clara', hex: '#E2AF89' },
  { id: 2, label: 'Média clara', hex: '#CE9267' },
  { id: 3, label: 'Média', hex: '#B17349' },
  { id: 4, label: 'Escura', hex: '#8B5334' },
  { id: 5, label: 'Retinta', hex: '#623A24' },
] as const;

const FACE_SHAPE_OPTIONS: ReadonlyArray<{ id: CoachAppearance['faceShape']; label: string }> = [
  { id: 'oval', label: 'Oval' },
  { id: 'quadrado', label: 'Quadrado' },
  { id: 'afilado', label: 'Afilado' },
];

const HAIR_STYLE_OPTIONS: ReadonlyArray<{ id: CoachAppearance['hairStyle']; label: string }> = [
  { id: 'curto', label: 'Curto' },
  { id: 'ondulado', label: 'Ondulado' },
  { id: 'moicano', label: 'Moicano' },
  { id: 'preso', label: 'Preso' },
  { id: 'calvo', label: 'Calvo' },
];

const HAIR_COLOR_SWATCHES = [
  { hex: '#181B22', label: 'Preto' },
  { hex: '#2E1F17', label: 'Castanho escuro' },
  { hex: '#553724', label: 'Castanho' },
  { hex: '#86623F', label: 'Loiro escuro' },
  { hex: '#C4A46C', label: 'Loiro' },
  { hex: '#6E3622', label: 'Ruivo' },
  { hex: '#7A8390', label: 'Grisalho' },
  { hex: '#E5E7EB', label: 'Branco' },
] as const;

const GLASSES_OPTIONS: ReadonlyArray<{
  id: NonNullable<CoachAppearance['glasses']>;
  label: string;
}> = [
  { id: 'nenhum', label: 'Nenhum' },
  { id: 'executivo', label: 'Executivo' },
  { id: 'esportivo', label: 'Esportivo' },
];

const TATTOO_STYLE_OPTIONS: ReadonlyArray<{
  id: NonNullable<CoachAppearance['tattooStyle']>;
  label: string;
}> = [
  { id: 'nenhuma', label: 'Nenhuma' },
  { id: 'antebraco_dir', label: 'Antebraço Dir.' },
  { id: 'manga_esq', label: 'Manga Esq.' },
  { id: 'manga_dir', label: 'Manga Dir.' },
  { id: 'duas_mangas', label: 'Duas Mangas' },
  { id: 'mangas_e_pescoco', label: 'Mangas e Pescoço' },
];

const OUTFIT_COLOR_OPTIONS = [
  { value: '', label: 'Cor do Clube', hex: '' },
  { value: '#13223A', label: 'Azul-Marinho', hex: '#13223A' },
  { value: '#2B3340', label: 'Grafite', hex: '#2B3340' },
  { value: '#12151C', label: 'Preto', hex: '#12151C' },
  { value: '#5C1B2A', label: 'Vinho', hex: '#5C1B2A' },
  { value: '#E5E7EB', label: 'Branco', hex: '#E5E7EB' },
] as const;

const ACCENT_COLOR_OPTIONS = [
  { value: '', label: 'Cor do Clube', hex: '' },
  { value: '#D9A436', label: 'Dourado', hex: '#D9A436' },
  { value: '#B91C1C', label: 'Vermelho', hex: '#B91C1C' },
  { value: '#2563EB', label: 'Azul', hex: '#2563EB' },
  { value: '#CBD5E1', label: 'Prata', hex: '#CBD5E1' },
  { value: '#181B22', label: 'Preto', hex: '#181B22' },
] as const;

const COACH_CREATOR_TABS: ReadonlyArray<{ id: CoachCreatorTab; label: string }> = [
  { id: 'rosto', label: 'Rosto' },
  { id: 'cabelo', label: 'Cabelo' },
  { id: 'acessorios', label: 'Acessórios' },
  { id: 'traje', label: 'Traje' },
];

const BEARD_STYLE_OPTIONS: ReadonlyArray<{ id: CoachAppearance['beardStyle']; label: string }> = [
  { id: 'nenhuma', label: 'Nenhuma' },
  { id: 'curta', label: 'Curta' },
  { id: 'cheia', label: 'Cheia' },
  { id: 'cavanhaque', label: 'Cavanhaque' },
];

const EYE_STYLE_OPTIONS: ReadonlyArray<{ id: CoachAppearance['eyeStyle']; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'focado', label: 'Focado' },
  { id: 'largo', label: 'Largo' },
];

const EYE_COLOR_SWATCHES = [
  { hex: '#2E1D14', label: 'Castanho escuro' },
  { hex: '#5E4226', label: 'Castanho' },
  { hex: '#855C28', label: 'Mel' },
  { hex: '#356649', label: 'Verde' },
  { hex: '#3B6B94', label: 'Azul' },
  { hex: '#4B5D70', label: 'Cinza' },
] as const;

const MOUTH_STYLE_OPTIONS: ReadonlyArray<{ id: CoachAppearance['mouthStyle']; label: string }> = [
  { id: 'serio', label: 'Sério' },
  { id: 'confiante', label: 'Confiante' },
  { id: 'sorriso', label: 'Sorriso' },
];

const BODY_TYPE_OPTIONS: ReadonlyArray<{ id: CoachAppearance['bodyType']; label: string }> = [
  { id: 'atletico', label: 'Atlético' },
  { id: 'medio', label: 'Médio' },
  { id: 'forte', label: 'Forte' },
];

const OUTFIT_25D_OPTIONS: ReadonlyArray<{ id: CoachAppearance['outfit']; label: string }> = [
  { id: 'agasalho', label: 'Agasalho' },
  { id: 'terno', label: 'Terno' },
  { id: 'polo', label: 'Polo' },
];

export function NewGameWizard({
  step,
  careerMode,
  regionId,
  selectedLeagueId,
  selectedClubId,
  selectedNationalTeamId,
  coachDraft,
  activeDataProfile,
  activeDataPack,
  onChangeProfile,
  onChangeCareerMode,
  onChangeRegion,
  onOpenDataPacks,
  onSelectLeague,
  onSelectClub,
  onSelectNationalTeam,
  onChangeCoach,
  onBack,
  onNextStep,
  onConfirmCareer,
}: NewGameWizardProps) {
  const [nameError, setNameError] = useState<string | null>(null);
  const [clubSearch, setClubSearch] = useState('');
  const [clubFilter, setClubFilter] = useState<ClubQuickFilter>('all');
  const [coachTab, setCoachTab] = useState<CoachCreatorTab>('rosto');

  const currentAppearance: CoachAppearance = useMemo(
    () => ({
      ...DEFAULT_COACH_APPEARANCE,
      ...coachDraft.appearance,
    }),
    [coachDraft.appearance]
  );

  const handleUpdateAppearance = (patch: Partial<CoachAppearance>) => {
    const nextAppearance: CoachAppearance = {
      ...currentAppearance,
      ...patch,
    };
    const mappedOutfit: CoachProfile['outfit'] =
      nextAppearance.outfit === 'terno'
        ? 'terno'
        : nextAppearance.outfit === 'polo'
          ? 'moderno'
          : 'agasalho';
    onChangeCoach({
      ...coachDraft,
      appearance: nextAppearance,
      outfit: mappedOutfit,
      portraitUrl: undefined,
      avatarUrl: undefined,
      portraitAssetId: undefined,
      avatarAssetId: undefined,
      assetOrigin: 'generated-fallback',
    });
  };

  const handleRandomizeAppearance = () => {
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const randSlider = (min: number, max: number) =>
      Math.round((min + Math.random() * (max - min)) * 100) / 100;
    const pickedOutfitColor = pick(OUTFIT_COLOR_OPTIONS).value;
    const pickedAccentColor = pick(ACCENT_COLOR_OPTIONS).value;
    const activeTattoos = TATTOO_STYLE_OPTIONS.filter((opt) => opt.id !== 'nenhuma');
    const pickedTattooStyle: NonNullable<CoachAppearance['tattooStyle']> =
      Math.random() < 0.35 ? pick(activeTattoos).id : 'nenhuma';
    handleUpdateAppearance({
      skinTone: pick(SKIN_TONE_SWATCHES).id,
      faceShape: pick(FACE_SHAPE_OPTIONS).id,
      hairStyle: pick(HAIR_STYLE_OPTIONS).id,
      hairColor: pick(HAIR_COLOR_SWATCHES).hex,
      beardStyle: pick(BEARD_STYLE_OPTIONS).id,
      eyeStyle: pick(EYE_STYLE_OPTIONS).id,
      eyeColor: pick(EYE_COLOR_SWATCHES).hex,
      mouthStyle: pick(MOUTH_STYLE_OPTIONS).id,
      bodyType: pick(BODY_TYPE_OPTIONS).id,
      outfit: pick(OUTFIT_25D_OPTIONS).id,
      faceWidth: randSlider(0.92, 1.08),
      headHeight: randSlider(0.94, 1.06),
      shoulderWidth: randSlider(0.92, 1.1),
      glasses: pick(GLASSES_OPTIONS).id,
      tattooStyle: pickedTattooStyle,
      outfitColor: pickedOutfitColor || undefined,
      accentColor: pickedAccentColor || undefined,
    });
  };

  // Guaranteed non-empty effective DataPack when in private-real mode (never renders blank screens)
  const effectivePrivatePack = useMemo<DataPack | null>(() => {
    if (activeDataProfile !== 'private-real') return null;
    if (activeDataPack && activeDataPack.clubs.length >= 2 && activeDataPack.competitions.length >= 1) {
      return activeDataPack;
    }
    return buildPrivateRealBlueprintPack(regionId, 2026);
  }, [activeDataProfile, activeDataPack, regionId]);

  const isPrivatePack = activeDataProfile === 'private-real' && Boolean(effectivePrivatePack);

  const availableLeagues = useMemo(() => {
    if (isPrivatePack && effectivePrivatePack) {
      const leagueComps = effectivePrivatePack.competitions.filter((c) => c.type === 'league');
      const list = (leagueComps.length > 0 ? leagueComps : effectivePrivatePack.competitions).map((comp) => {
        const clubCount =
          comp.clubIds?.length ??
          effectivePrivatePack.clubs.filter((c) => c.competitionId === comp.id || c.leagueId === comp.id).length;
        const sampleClub = effectivePrivatePack.clubs.find(
          (c) => c.competitionId === comp.id || c.leagueId === comp.id
        );
        return {
          id: comp.id,
          country: sampleClub?.country ?? 'Brasil',
          name: comp.name,
          shortName: comp.shortName ?? comp.name,
          tier: (comp.tier ?? 1) as 1 | 2 | 3 | 4,
          clubCount: Math.max(clubCount, effectivePrivatePack.clubs.length > 0 ? clubCount : 0),
          description: `${effectivePrivatePack.name} · ${clubCount} clubes prontos com elenco nomeado e ratings derivados.`,
        };
      });
      if (list.length > 0) return list;
    }
    return LEAGUE_TEMPLATES;
  }, [isPrivatePack, effectivePrivatePack]);

  const selectedLeague =
    availableLeagues.find((l) => l.id === selectedLeagueId) ?? availableLeagues[0];

  const leagueClubs = useMemo(() => {
    if (isPrivatePack && effectivePrivatePack) {
      const matched = effectivePrivatePack.clubs.filter(
        (c) =>
          c.competitionId === selectedLeague?.id ||
          c.leagueId === selectedLeague?.id ||
          availableLeagues.length === 1
      );
      const source = matched.length > 0 ? matched : effectivePrivatePack.clubs;
      return source.map((c) => ({
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        city: c.city,
        state: c.state,
        country: c.country,
        leagueId: c.competitionId,
        stadium: c.stadium,
        stadiumCapacity: c.stadiumCapacity,
        reputation: c.reputation,
        fanBase: c.fanBase,
        budget: c.budget,
        formation: c.preferredFormation ?? ('4-3-3' as const),
        colors: c.colors,
        badgePattern: c.badgePattern,
        badgeShape: c.badgeShape,
        tier: c.tier,
        boardProject: c.boardProject,
        pressForecast: c.pressForecast,
        difficultyLabel: c.difficultyLabel,
        youthStrength: c.youthStrength,
        inCrisis: c.inCrisis,
        newlyPromoted: c.newlyPromoted,
        titlesCount: c.titlesCount,
        keyPlayers: effectivePrivatePack.players
          .filter((p) => p.clubId === c.id)
          .sort((a, b) => b.overall - a.overall)
          .slice(0, 4),
      }));
    }
    const matched = CLUB_TEMPLATES.filter((c) => c.leagueId === selectedLeague?.id);
    const source = matched.length > 0 ? matched : CLUB_TEMPLATES;
    const lgTier = selectedLeague?.tier ?? 1;
    return source.map((c) => {
      const highRep = lgTier === 1 ? 80 : lgTier === 2 ? 70 : lgTier === 3 ? 65 : 59;
      const midRep = lgTier === 1 ? 74 : lgTier === 2 ? 67 : lgTier === 3 ? 62 : 57;
      const crisisBudget = lgTier === 1 ? 12_000_000 : lgTier === 2 ? 5_200_000 : lgTier === 3 ? 2_200_000 : 950_000;
      const promotedRep = lgTier === 1 ? 71 : lgTier === 2 ? 66 : lgTier === 3 ? 61 : 56;
      return {
        ...c,
        boardProject:
          c.reputation >= highRep
            ? lgTier === 1
              ? 'Disputar o título e hegemonia nacional'
              : 'Brigar pelo título e acesso garantido'
            : lgTier >= 3
              ? 'Consolidar projeto e sonhar com o acesso'
              : 'Consolidar campanha segura na tabela',
        pressForecast: c.reputation >= highRep ? 'Favorito ao G4' : 'Meio de tabela',
        difficultyLabel: (c.reputation >= highRep ? 'Fácil' : c.reputation >= midRep ? 'Média' : 'Difícil') as 'Fácil' | 'Média' | 'Difícil',
        youthStrength: c.tier === 'pequeno' ? 80 : 75,
        inCrisis: c.budget < crisisBudget,
        newlyPromoted: c.reputation <= promotedRep,
        titlesCount: c.reputation >= 80 ? 3 : 0,
        keyPlayers: [] as Array<{ id: string; name: string; position: string; overall: number }>,
      };
    });
  }, [isPrivatePack, effectivePrivatePack, selectedLeague, availableLeagues.length]);

  const filteredClubs = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    return leagueClubs.filter((c) => {
      if (q && !c.name.toLowerCase().includes(q) && !c.city.toLowerCase().includes(q) && !c.state.toLowerCase().includes(q)) {
        return false;
      }
      if (clubFilter === 'easy') return c.reputation >= 80;
      if (clubFilter === 'hard') return c.reputation < 75;
      if (clubFilter === 'youth') return (c.youthStrength ?? 70) >= 80;
      if (clubFilter === 'crisis') return Boolean(c.inCrisis);
      if (clubFilter === 'promoted') return Boolean(c.newlyPromoted);
      return true;
    });
  }, [leagueClubs, clubSearch, clubFilter]);

  const selectedClub =
    leagueClubs.find((c) => c.id === selectedClubId) ?? leagueClubs[0];

  const allAvailableClubs = useMemo(() => {
    const raw =
      isPrivatePack && effectivePrivatePack
        ? effectivePrivatePack.clubs.map((c) => ({ id: c.id, name: c.name, state: c.state }))
        : CLUB_TEMPLATES.map((c) => ({ id: c.id, name: c.name, state: c.state }));
    return [...raw].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [isPrivatePack, effectivePrivatePack]);

  const favoriteClubName = useMemo(() => {
    if (!coachDraft.favoriteClubId) return null;
    return allAvailableClubs.find((c) => c.id === coachDraft.favoriteClubId)?.name ?? null;
  }, [allAvailableClubs, coachDraft.favoriteClubId]);

  const availableNationalTeams = useMemo(() => {
    if (activeDataProfile === 'fictional') return FICTIONAL_NATIONAL_TEAM_SEEDS;
    return effectivePrivatePack?.nationalTeams && effectivePrivatePack.nationalTeams.length > 0
      ? effectivePrivatePack.nationalTeams
      : NATIONAL_TEAM_SEEDS;
  }, [activeDataProfile, effectivePrivatePack]);

  const selectedNationalTeam =
    availableNationalTeams.find((n) => n.id === selectedNationalTeamId) ?? availableNationalTeams[0];

  const targetRank = selectedClub && selectedLeague
    ? selectedLeague.clubCount >= 18
      ? selectedClub.reputation >= 82
        ? 4
        : selectedClub.reputation >= 76
          ? 8
          : 14
      : selectedClub.reputation >= 70
        ? 4
        : 6
    : 4;

  const stepMeta: Record<WizardStepId, { num: number; title: string; sub: string }> = {
    profile: {
      num: 1,
      title: 'Perfil e Base de Dados',
      sub: 'Configuração de Base · Escolha entre Base Real Privada ou Universo Fictício Isolado',
    },
    career_type: {
      num: 1,
      title: 'Tipo de Carreira',
      sub: 'Etapa 1 de 6 · Escolha entre Clube, Seleção Nacional ou Carreira Dupla',
    },
    country: {
      num: 2,
      title: 'País e Região',
      sub: 'Etapa 2 de 6 · Selecione a região esportiva para carregar ligas e clubes',
    },
    league: {
      num: 3,
      title: 'Liga Principal',
      sub: `Etapa 3 de 6 · ${availableLeagues.length} competição(ões) carregada(s)`,
    },
    club: {
      num: 4,
      title:
        careerMode === 'national'
          ? 'Escolha da Seleção'
          : careerMode === 'dual'
            ? 'Clube e Seleção'
            : 'Escolha do Clube',
      sub: `Etapa 4 de 6 · ${selectedLeague?.name ?? 'Liga'} (${leagueClubs.length} clubes disponíveis)`,
    },
    coach: {
      num: 5,
      title: 'Perfil do Treinador',
      sub: 'Etapa 5 de 6 · Personalize a aparência e o perfil do seu treinador',
    },
    summary: {
      num: 6,
      title: 'Resumo da Carreira',
      sub: 'Etapa 6 de 6 · Confirme os detalhes antes de iniciar sua carreira',
    },
  };

  const handleCoachNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (coachDraft.name.trim().length < 2) {
      setNameError('Informe o nome do treinador (mínimo 2 caracteres).');
      return;
    }
    setNameError(null);
    onNextStep();
  };

  const canAdvance =
    step === 'club'
      ? Boolean(selectedClub) && (careerMode !== 'national' && careerMode !== 'dual' ? true : Boolean(selectedNationalTeam))
      : step === 'league'
        ? Boolean(selectedLeague)
        : true;

  return (
    <div className="relative min-h-screen" style={{ color: 'var(--color-text-primary)' }}>
      <StadiumBackdrop intensity="ambient" />

      <header
        className="stadium-header-bar safe-area-top safe-area-x sticky top-0 z-20"
        style={{
          backgroundColor: 'rgba(11, 18, 32, 0.96)',
          color: '#F5F7FA',
          borderBottomColor: 'rgba(255, 255, 255, 0.12)',
        }}
      >
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] border border-white/15 bg-[#132536] px-3 py-1.5 text-xs font-bold text-[#D9E2EA] hover:bg-[#1A3043]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voltar</span>
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold tracking-wide uppercase leading-tight text-white">
                <span className="hidden sm:inline">{GAME_TITLE} · </span>
                {stepMeta[step].title}
              </h1>
              <p className="truncate text-xs font-semibold text-[#9EB2C9]">
                {stepMeta[step].sub}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenDataPacks}
              className="focus-ring hidden min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] border border-white/15 bg-[#132536] px-2.5 py-1.5 text-xs font-bold text-[#D9E2EA] hover:bg-[#1A3043] sm:inline-flex"
            >
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{DATA_PROFILE_LABELS[activeDataProfile]}</span>
            </button>
            {step !== 'coach' && step !== 'summary' && (
              <button
                type="button"
                disabled={!canAdvance}
                onClick={onNextStep}
                className="btn-action focus-ring inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] px-4 py-2 text-xs font-bold whitespace-nowrap disabled:opacity-70"
              >
                <span>
                  {step === 'club' && selectedClub
                    ? careerMode === 'national'
                      ? `Avançar com ${selectedNationalTeam?.shortName ?? 'Seleção'}`
                      : `Avançar com ${selectedClub.shortName}`
                    : 'Continuar'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10">
      {/* Progress Strip */}
      <div className="mx-auto max-w-[1280px] px-4 pt-4 sm:px-6">
        <div className="grid grid-cols-6 gap-1.5">
          {(['career_type', 'country', 'league', 'club', 'coach', 'summary'] as WizardStepId[]).map((sid, i) => (
            <div
              key={sid}
              className="h-1.5 rounded-full transition-colors"
              style={{
                backgroundColor:
                  i + 1 <= stepMeta[step].num ? '#6CC4F5' : 'rgba(217,226,234,0.18)',
              }}
            />
          ))}
        </div>
      </div>

      {/* STEP 1: PROFILE / DATAPACK */}
      {step === 'profile' && (
        <div className="mx-auto max-w-4xl px-4 py-7 sm:px-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onChangeProfile('private-real')}
              className="stadium-panel focus-ring p-5 text-left"
              style={
                activeDataProfile === 'private-real'
                  ? { borderColor: '#FFC53D', boxShadow: '0 0 0 1px #FFC53D' }
                  : undefined
              }
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-display text-lg font-bold uppercase text-[#FFC53D]">
                  <Sparkles className="h-4 w-4" />
                  Base Real Privada (Uso Pessoal)
                </span>
                {activeDataProfile === 'private-real' && <Check className="h-5 w-5 text-[#FFC53D]" />}
              </div>
              <p className="mt-2 text-xs text-[#D9E2EA]">
                Clubes reais do Brasil (Série A + B), América do Sul e Europa, atletas atuais com ratings derivados auditáveis (OpenFootball CC0 + Modelo Prancheta v1.0) e 12 Seleções Nacionais.
              </p>
              <div className="mt-3 text-[11px] font-semibold text-[#6CC4F5]">
                Pronta para jogar agora · Suporta importação JSON, OpenFootball (.txt) e CSV de ratings
              </div>
            </button>

            <button
              type="button"
              onClick={() => onChangeProfile('fictional')}
              className="stadium-panel focus-ring p-5 text-left"
              style={
                activeDataProfile === 'fictional'
                  ? { borderColor: '#6CC4F5', boxShadow: '0 0 0 1px #6CC4F5' }
                  : undefined
              }
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-display text-lg font-bold uppercase text-[#6CC4F5]">
                  <Shield className="h-4 w-4" />
                  Universo Fictício Isolado (Público)
                </span>
                {activeDataProfile === 'fictional' && <Check className="h-5 w-5 text-[#6CC4F5]" />}
              </div>
              <p className="mt-2 text-xs text-[#D9E2EA]">
                56 clubes brasileiros originais, 8 seleções fictícias e atletas 100% ficcionais. Isolamento total: zero vazamento de nomes reais ou assets privados.
              </p>
              <div className="mt-3 text-[11px] font-semibold text-[#4ADE80]">
                100% seguro para distribuição pública · Sem marcas reais
              </div>
            </button>
          </div>

          <div className="stadium-panel-alt flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
            <div>
              <strong className="text-white">Quer importar um DataPack JSON, OpenFootball (.txt) ou CSV de ratings privados?</strong>
              <p className="text-[#9EB2C9]">Você pode carregar sua base agora ou usar o catálogo regional já embutido.</p>
            </div>
            <button
              type="button"
              onClick={onOpenDataPacks}
              className="btn-action rounded-[4px] px-3.5 py-2 font-bold inline-flex min-h-11 items-center gap-1.5"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Gerenciar DataPacks</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 1: CAREER TYPE */}
      {step === 'career_type' && (
        <div className="mx-auto max-w-5xl px-4 py-7 sm:px-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6CC4F5]">
                Nova Jornada
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold uppercase text-white">
                Escolha seu formato de carreira
              </h2>
            </div>
            <span className="rounded bg-[#0B1220]/90 border border-white/10 px-2.5 py-1 text-[11px] text-[#9EB2C9]">
              Base ativa: <strong className="text-white">{DATA_PROFILE_LABELS[activeDataProfile]}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(
              [
                {
                  id: 'club' as CareerMode,
                  title: 'Treinador de Clube',
                  icon: Briefcase,
                  accent: '#6CC4F5',
                  desc: 'Comande um clube em ligas nacionais, estaduais, Copa do Brasil e torneios continentais.',
                  highlights: ['Mercado e finanças', 'Temporada completa'],
                  tag: 'Clássico',
                },
                {
                  id: 'dual' as CareerMode,
                  title: 'Carreira Dupla (Clube e Seleção)',
                  icon: Globe,
                  accent: '#FFC53D',
                  desc: 'Dirija simultaneamente seu clube e uma Seleção Nacional, administrando convocações, Data FIFA e Copa do Mundo.',
                  highlights: ['Clube + Seleção', 'Eliminatórias e Copa'],
                  tag: 'Recomendado',
                },
                {
                  id: 'national' as CareerMode,
                  title: 'Treinador de Seleção Nacional',
                  icon: Flag,
                  accent: '#4ADE80',
                  desc: 'Foque nas convocações de 23 atletas, amistosos internacionais, torneios continentais e Copa do Mundo.',
                  highlights: ['Lista de 23 atletas', 'Ranking FIFA'],
                  tag: 'Internacional',
                },
                {
                  id: 'free' as CareerMode,
                  title: 'Carreira Livre',
                  icon: Trophy,
                  accent: '#A78BFA',
                  desc: 'Comece no clube escolhido com liberdade para aceitar convites de seleções ou mudar de projeto ao fim da época.',
                  highlights: ['Convites dinâmicos', 'Sem restrições'],
                  tag: 'Sandbox',
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = careerMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeCareerMode(opt.id)}
                  className="stadium-panel focus-ring group relative flex flex-col justify-between overflow-hidden p-5 text-left transition-all hover:brightness-105"
                  style={
                    active
                      ? {
                          borderColor: opt.accent,
                          boxShadow: `0 0 0 1px ${opt.accent}, 0 12px 28px rgba(10, 18, 32, 0.45)`,
                        }
                      : undefined
                  }
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border"
                          style={{
                            borderColor: `${opt.accent}55`,
                            backgroundColor: `${opt.accent}18`,
                            color: opt.accent,
                          }}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div>
                          <span className="font-display text-lg font-bold uppercase text-white leading-tight block">
                            {opt.title}
                          </span>
                          <span
                            className="mt-0.5 inline-block text-[10px] font-bold uppercase tracking-wider"
                            style={{ color: opt.accent }}
                          >
                            {opt.tag}
                          </span>
                        </div>
                      </div>
                      {active && (
                        <span
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#09111E]"
                          style={{ backgroundColor: opt.accent }}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-[#D9E2EA]">{opt.desc}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                    {opt.highlights.map((item) => (
                      <span
                        key={item}
                        className="rounded bg-[#0B1220]/90 px-2 py-0.5 text-[10px] font-semibold text-[#B8C7D9]"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: COUNTRY / REGION */}
      {step === 'country' && (
        <div className="mx-auto max-w-4xl px-4 py-7 sm:px-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(
              [
                {
                  id: 'brasil' as RegionId,
                  title: 'Brasil',
                  desc:
                    activeDataProfile === 'private-real'
                      ? 'Brasileirão Série A (20 clubes reais) + Série B (12 clubes), Estaduais, Copa do Brasil e 12 Seleções.'
                      : 'Série A (20) + Série B (12) + Série C (12) + Série D (12), Estaduais, Copa Nacional e Seleções Fictícias.',
                  badge: activeDataProfile === 'private-real' ? '32 clubes' : '56 clubes · 4 divisões',
                },
                {
                  id: 'america_sul' as RegionId,
                  title: 'América do Sul (CONMEBOL)',
                  desc: 'Clubes do Brasil + potências sul-americanas (River, Boca, Peñarol, Nacional, Olimpia, Atlético Nacional) e Libertadores.',
                  badge: activeDataProfile === 'private-real' ? '38 clubes' : 'Brasil + Seleções',
                },
                {
                  id: 'europa' as RegionId,
                  title: 'Europa Elite',
                  desc: 'Clubes europeus de topo (Real Madrid, Barcelona, Man City, Arsenal, Liverpool, Bayern, PSG, Inter) em liga continental.',
                  badge: activeDataProfile === 'private-real' ? '8 potências EU' : 'Requer Base Privada',
                },
                {
                  id: 'mundo' as RegionId,
                  title: 'Mundo Completo',
                  desc: 'Todas as ligas carregadas simultaneamente: Brasil Série A e B, CONMEBOL, Europa Elite e 12 Seleções no Ranking FIFA.',
                  badge: activeDataProfile === 'private-real' ? '46 clubes + 12 sel.' : 'Modo Brasil',
                },
              ] as const
            ).map((reg) => {
              const active = regionId === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => onChangeRegion(reg.id)}
                  className="stadium-panel focus-ring p-5 text-left"
                  style={
                    active
                      ? { borderColor: '#6CC4F5', boxShadow: '0 0 0 1px #6CC4F5' }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-display text-lg font-bold uppercase">
                      <Flag className="h-4 w-4 text-[#FFC53D]" />
                      {reg.title}
                    </span>
                    {active && <Check className="h-5 w-5 text-[#6CC4F5]" />}
                  </div>
                  <p className="mt-2 text-xs text-[#D9E2EA]">{reg.desc}</p>
                  <div className="mt-3 text-[11px] font-bold tabular-nums text-[#6CC4F5]">{reg.badge}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 4: LEAGUE */}
      {step === 'league' && (
        <div className="mx-auto max-w-3xl space-y-3 px-4 py-7 sm:px-6">
          {availableLeagues.length === 0 ? (
            <div className="stadium-panel p-6 text-center space-y-3">
              <AlertTriangle className="h-8 w-8 text-[#FFC53D] mx-auto" />
              <div className="font-bold">Nenhuma liga encontrada neste pacote.</div>
              <button
                type="button"
                onClick={() => onChangeRegion('brasil')}
                className="btn-action inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2 text-xs font-bold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Recarregar Ligas do Brasil</span>
              </button>
            </div>
          ) : (
            availableLeagues.map((league) => {
              const active = league.id === selectedLeague?.id;
              return (
                <button
                  key={league.id}
                  type="button"
                  onClick={() => onSelectLeague(league.id)}
                  className="stadium-panel focus-ring flex w-full items-start justify-between gap-4 p-5 text-left"
                  style={active ? { borderColor: '#6CC4F5', boxShadow: '0 0 0 1px #6CC4F5' } : undefined}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                      <Trophy className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
                      <span>{league.name}</span>
                      <span className="rounded bg-[#0B1220] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#6CC4F5]">
                        {league.clubCount} clubes · {league.country}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#B8C7D9]">{league.description}</p>
                  </div>
                  {active && <Check className="h-5 w-5 shrink-0 text-[#6CC4F5]" aria-hidden="true" />}
                </button>
              );
            })
          )}
        </div>
      )}

      {/* STEP 5: CLUB &/OR NATIONAL TEAM */}
      {step === 'club' && (
        <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 space-y-5">
          {/* National Team picker when careerMode is national or dual */}
          {(careerMode === 'national' || careerMode === 'dual') && (
            <section className="stadium-panel p-4">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <h2 className="font-display text-base font-bold uppercase text-[#FFC53D] flex items-center gap-2">
                  <Flag className="h-4 w-4" />
                  <span>Escolha sua Seleção Nacional ({availableNationalTeams.length} disponíveis)</span>
                </h2>
                <span className="text-xs font-semibold text-[#6CC4F5]">
                  Selecionada: {selectedNationalTeam?.name}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {availableNationalTeams.map((nt, idx) => {
                  const active = nt.id === selectedNationalTeam?.id;
                  return (
                    <button
                      key={nt.id}
                      type="button"
                      onClick={() => onSelectNationalTeam(nt.id)}
                      className="stadium-panel-alt focus-ring p-3 text-left text-xs"
                      style={
                        active
                          ? { borderColor: '#FFC53D', boxShadow: '0 0 0 1px #FFC53D' }
                          : undefined
                      }
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold tabular-nums text-[#FFC53D]">#{idx + 1}</span>
                        <span className="text-[10px] text-[#9EB2C9]">{nt.confederation}</span>
                      </div>
                      <div className="mt-1 font-bold text-white truncate">{nt.name}</div>
                      <div className="text-[10px] tabular-nums text-[#6CC4F5]">{nt.rankingPoints} pts FIFA</div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Club Filters + Rich Preview */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-4">
              <div className="stadium-panel p-3.5 flex flex-wrap items-center gap-2.5">
                <label className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 opacity-60" />
                  <input
                    type="search"
                    value={clubSearch}
                    onChange={(e) => setClubSearch(e.target.value)}
                    placeholder="Buscar clube, cidade ou estado..."
                    className="stadium-panel-alt w-full py-2 pl-8 pr-3 text-xs"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <Filter className="h-3.5 w-3.5 text-[#6CC4F5]" />
                  {(
                    [
                      ['all', 'Todos'],
                      ['easy', 'Gigantes'],
                      ['hard', 'Desafio'],
                      ['youth', 'Base Forte'],
                      ['crisis', 'Em Crise'],
                      ['promoted', 'Acesso'],
                    ] as const
                  ).map(([fid, label]) => (
                    <button
                      key={fid}
                      type="button"
                      onClick={() => setClubFilter(fid)}
                      className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                        clubFilter === fid
                          ? 'bg-[#6CC4F5] text-[#0B1220]'
                          : 'bg-[#0B1220] text-[#D9E2EA] border border-[#2C4261]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredClubs.length === 0 ? (
                <div className="stadium-panel p-6 text-center space-y-2 text-xs">
                  <div className="font-bold">Nenhum clube corresponde ao filtro atual.</div>
                  <button
                    type="button"
                    onClick={() => {
                      setClubSearch('');
                      setClubFilter('all');
                    }}
                    className="btn-action rounded px-3 py-1.5 font-bold"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredClubs.map((club) => {
                    const active = club.id === selectedClub?.id;
                    return (
                      <button
                        key={club.id}
                        type="button"
                        onClick={() => onSelectClub(club.id)}
                        className="stadium-panel focus-ring flex flex-col justify-between p-3.5 text-left"
                        style={
                          active
                            ? { borderColor: '#6CC4F5', boxShadow: '0 0 0 1px #6CC4F5' }
                            : undefined
                        }
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ClubCrest
                              shortName={club.shortName}
                              colors={club.colors}
                              pattern={club.badgePattern}
                              shape={club.badgeShape}
                              tier={club.tier}
                              size="md"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-bold">{club.name}</div>
                              <div className="truncate text-[11px] text-[#9EB2C9]">
                                {club.city}/{club.state} · {club.country}
                              </div>
                            </div>
                          </div>
                          {active && <Check className="h-4 w-4 shrink-0 text-[#6CC4F5]" />}
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2.5 text-[11px] tabular-nums">
                          <div>
                            <div className="text-[10px] text-[#9EB2C9]">Força</div>
                            <div className="font-bold text-[#FFC53D]">{club.reputation}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#9EB2C9]">Caixa</div>
                            <div className="font-bold">{formatCurrencyShortBRL(club.budget)}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#9EB2C9]">Desafio</div>
                            <div className="font-bold text-[#6CC4F5]">{club.difficultyLabel ?? 'Média'}</div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Rich Club Dossier Preview */}
            {selectedClub && (
              <aside className="stadium-panel cut-corner-card p-5 lg:col-span-4 h-fit lg:sticky lg:top-20">
                <div className="flex items-center gap-3 border-b border-white/10 pb-4">
                  <ClubCrest
                    shortName={selectedClub.shortName}
                    colors={selectedClub.colors}
                    pattern={selectedClub.badgePattern}
                    shape={selectedClub.badgeShape}
                    tier={selectedClub.tier}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase text-[#6CC4F5]">
                      {selectedLeague?.shortName ?? 'Liga Principal'}
                    </div>
                    <h3 className="truncate font-display text-2xl font-bold uppercase text-white">
                      {selectedClub.name}
                    </h3>
                    <div className="truncate text-xs text-[#9EB2C9]">
                      {selectedClub.stadium} ({selectedClub.stadiumCapacity.toLocaleString('pt-BR')} lugares)
                    </div>
                  </div>
                </div>

                <dl className="mt-4 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#9EB2C9]">Orçamento de caixa</dt>
                    <dd className="font-bold tabular-nums text-[#4ADE80]">{formatCurrencyShortBRL(selectedClub.budget)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9EB2C9]">Reputação / Torcida</dt>
                    <dd className="font-bold tabular-nums">{selectedClub.reputation}/100 · {selectedClub.fanBase}/100</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9EB2C9]">Previsão da imprensa</dt>
                    <dd className="font-semibold text-[#FFC53D]">{selectedClub.pressForecast ?? `Top ${targetRank}`}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#9EB2C9]">Projeto da diretoria</dt>
                    <dd className="text-right font-semibold max-w-[60%]">{selectedClub.boardProject ?? `Terminar no Top ${targetRank}`}</dd>
                  </div>
                </dl>

                {selectedClub.keyPlayers && selectedClub.keyPlayers.length > 0 && (
                  <div className="mt-4 border-t border-white/10 pt-3">
                    <div className="text-[11px] font-bold uppercase text-[#6CC4F5] flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      Destaques do Elenco (Ratings Derivados)
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {selectedClub.keyPlayers.map((kp) => (
                        <div key={kp.id} className="flex items-center justify-between text-xs bg-[#0B1220] px-2.5 py-1.5 rounded">
                          <span className="font-semibold text-white">
                            {kp.name} <span className="text-[#9EB2C9]">({kp.position})</span>
                          </span>
                          <span className="font-display text-sm font-bold tabular-nums text-[#FFC53D]">{kp.overall}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            )}
          </div>
        </div>
      )}

      {/* STEP 5: COACH PROFILE */}
      {step === 'coach' && selectedClub && (
        <div className="mx-auto max-w-4xl px-4 py-7 sm:px-6">
          <div className="stadium-panel cut-corner-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div className="flex items-center gap-4 min-w-0">
                <ClubCrest
                  shortName={selectedClub.shortName}
                  colors={selectedClub.colors}
                  pattern={selectedClub.badgePattern}
                  tier={selectedClub.tier}
                  size="lg"
                />
                <div className="min-w-0">
                  <h2 className="truncate font-display text-xl font-bold uppercase">{selectedClub.name}</h2>
                  <p className="truncate text-xs text-[#9EB2C9]">
                    {selectedLeague?.name}
                    {careerMode === 'dual' && selectedNationalTeam
                      ? ` + ${selectedNationalTeam.name}`
                      : ''}
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleCoachNext} className="mt-6 space-y-6">
              <div>
                <label htmlFor="coach-name-input" className="block text-xs font-semibold">
                  Nome do treinador
                </label>
                <input
                  id="coach-name-input"
                  type="text"
                  value={coachDraft.name}
                  onChange={(e) => {
                    onChangeCoach({ ...coachDraft, name: e.target.value });
                    if (nameError) setNameError(null);
                  }}
                  placeholder="Seu nome na prancheta"
                  className="stadium-panel-alt focus-ring mt-1.5 w-full px-3 py-2 text-sm"
                />
                {nameError && (
                  <p role="alert" className="mt-1.5 text-xs font-semibold text-[#D66666]">
                    {nameError}
                  </p>
                )}
              </div>

              {/* Criador do Treinador (Estilo RPG) */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold">Aparência do Treinador</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#6CC4F5]">
                    CRIADOR DO TREINADOR
                  </span>
                </div>

                <div className="stadium-panel-alt grid grid-cols-1 gap-5 rounded-[6px] p-4 md:grid-cols-[290px_1fr]">
                  {/* Preview interativo 3D */}
                  <div className="flex flex-col items-center justify-between gap-3 border-b border-white/10 pb-4 md:border-b-0 md:border-r md:pb-0 md:pr-5">
                    <Suspense
                      fallback={
                        <div className="flex h-[300px] w-full items-center justify-center rounded bg-[#0B1220] text-xs text-[#9EB2C9]">
                          Carregando prévia 3D do treinador...
                        </div>
                      }
                    >
                      <LazyCoach3DPreview
                        appearance={currentAppearance}
                        clubPrimary={selectedClub.colors.primary}
                        seed={coachDraft.avatarSeed ?? 12}
                        name={coachDraft.name}
                        className="h-[300px] w-full"
                      />
                    </Suspense>

                    <div className="flex w-full flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={handleRandomizeAppearance}
                        className="focus-ring inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-white/15 bg-[#0B1220] px-2.5 py-2 text-[11px] font-bold text-[#D9E2EA] hover:border-[#6CC4F5] hover:text-white"
                      >
                        <Shuffle className="h-3.5 w-3.5 text-[#6CC4F5]" aria-hidden="true" />
                        <span>Aleatório</span>
                      </button>
                    </div>
                  </div>

                  {/* Controles RPG em 4 abas limpas */}
                  <div className="flex flex-col gap-4">
                    <div
                      role="tablist"
                      aria-label="Categorias de aparência do treinador"
                      className="grid grid-cols-4 gap-1.5 rounded-[5px] bg-[#0B1220] p-1 border border-white/10"
                    >
                      {COACH_CREATOR_TABS.map((tab) => {
                        const active = coachTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setCoachTab(tab.id)}
                            className={`focus-ring rounded-[4px] px-2 py-1.5 text-[11px] font-bold transition-colors ${
                              active
                                ? 'bg-[#6CC4F5] text-[#09111E]'
                                : 'text-[#9EB2C9] hover:text-white'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* ABA 1: ROSTO */}
                    {coachTab === 'rosto' && (
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {/* Tom de pele (6 tons) */}
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Tom de pele
                          </span>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            {SKIN_TONE_SWATCHES.map((tone) => {
                              const active = currentAppearance.skinTone === tone.id;
                              return (
                                <button
                                  key={tone.id}
                                  type="button"
                                  title={tone.label}
                                  aria-label={`Tom de pele ${tone.label}`}
                                  onClick={() => handleUpdateAppearance({ skinTone: tone.id })}
                                  className="focus-ring h-7 w-7 rounded-full border-2 transition-transform hover:scale-105"
                                  style={{
                                    backgroundColor: tone.hex,
                                    borderColor: active ? '#6CC4F5' : 'rgba(255,255,255,0.2)',
                                    boxShadow: active ? '0 0 0 2px rgba(108,196,245,0.45)' : undefined,
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>

                        {/* Formato do rosto */}
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Formato do rosto
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {FACE_SHAPE_OPTIONS.map((opt) => {
                              const active = currentAppearance.faceShape === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateAppearance({ faceShape: opt.id })}
                                  className={`rounded px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Boca / Expressão */}
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Boca / Expressão
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {MOUTH_STYLE_OPTIONS.map((opt) => {
                              const active = currentAppearance.mouthStyle === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateAppearance({ mouthStyle: opt.id })}
                                  className={`rounded px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Olhos */}
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Olhos
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {EYE_STYLE_OPTIONS.map((opt) => {
                              const active = currentAppearance.eyeStyle === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateAppearance({ eyeStyle: opt.id })}
                                  className={`rounded px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Cor dos olhos */}
                        <div className="sm:col-span-2">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Cor dos olhos
                          </span>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            {EYE_COLOR_SWATCHES.map((swatch) => {
                              const active = currentAppearance.eyeColor === swatch.hex;
                              return (
                                <button
                                  key={swatch.hex}
                                  type="button"
                                  title={swatch.label}
                                  aria-label={`Cor dos olhos ${swatch.label}`}
                                  onClick={() => handleUpdateAppearance({ eyeColor: swatch.hex })}
                                  className="focus-ring h-6 w-6 rounded-full border-2 transition-transform hover:scale-105"
                                  style={{
                                    backgroundColor: swatch.hex,
                                    borderColor: active ? '#6CC4F5' : 'rgba(255,255,255,0.22)',
                                    boxShadow: active ? '0 0 0 2px rgba(108,196,245,0.45)' : undefined,
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>

                        {/* 3 Sliders RPG ao vivo */}
                        <div className="sm:col-span-2 space-y-2.5 border-t border-white/10 pt-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6CC4F5]">
                              Proporções 3D
                            </span>
                            {(currentAppearance.faceWidth !== 1 ||
                              currentAppearance.headHeight !== 1 ||
                              currentAppearance.shoulderWidth !== 1) && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateAppearance({
                                    faceWidth: 1.0,
                                    headHeight: 1.0,
                                    shoulderWidth: 1.0,
                                  })
                                }
                                className="text-[10px] font-semibold text-[#9EB2C9] hover:text-white"
                              >
                                Resetar
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                            <label className="block">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-[#D9E2EA]">Largura do Rosto</span>
                                <span className="text-[10px] font-semibold tabular-nums text-[#6CC4F5]">
                                  {Math.round((currentAppearance.faceWidth ?? 1) * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0.86}
                                max={1.16}
                                step={0.01}
                                value={currentAppearance.faceWidth ?? 1}
                                onChange={(e) =>
                                  handleUpdateAppearance({ faceWidth: parseFloat(e.target.value) })
                                }
                                className="mt-1 w-full accent-[#6CC4F5] cursor-pointer"
                              />
                            </label>

                            <label className="block">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-[#D9E2EA]">Altura da Cabeça</span>
                                <span className="text-[10px] font-semibold tabular-nums text-[#6CC4F5]">
                                  {Math.round((currentAppearance.headHeight ?? 1) * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0.9}
                                max={1.12}
                                step={0.01}
                                value={currentAppearance.headHeight ?? 1}
                                onChange={(e) =>
                                  handleUpdateAppearance({ headHeight: parseFloat(e.target.value) })
                                }
                                className="mt-1 w-full accent-[#6CC4F5] cursor-pointer"
                              />
                            </label>

                            <label className="block">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-[#D9E2EA]">Largura dos Ombros</span>
                                <span className="text-[10px] font-semibold tabular-nums text-[#6CC4F5]">
                                  {Math.round((currentAppearance.shoulderWidth ?? 1) * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0.86}
                                max={1.18}
                                step={0.01}
                                value={currentAppearance.shoulderWidth ?? 1}
                                onChange={(e) =>
                                  handleUpdateAppearance({
                                    shoulderWidth: parseFloat(e.target.value),
                                  })
                                }
                                className="mt-1 w-full accent-[#6CC4F5] cursor-pointer"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ABA 2: CABELO */}
                    {coachTab === 'cabelo' && (
                      <div className="space-y-4">
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Estilo de Cabelo
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {HAIR_STYLE_OPTIONS.map((opt) => {
                              const active = currentAppearance.hairStyle === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateAppearance({ hairStyle: opt.id })}
                                  className={`rounded px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Cor do Cabelo e Barba
                          </span>
                          <div className="mt-2 flex flex-wrap items-center gap-2.5">
                            {HAIR_COLOR_SWATCHES.map((swatch) => {
                              const active = currentAppearance.hairColor === swatch.hex;
                              return (
                                <button
                                  key={swatch.hex}
                                  type="button"
                                  title={swatch.label}
                                  aria-label={`Cor do cabelo ${swatch.label}`}
                                  onClick={() => handleUpdateAppearance({ hairColor: swatch.hex })}
                                  className="focus-ring h-7 w-7 rounded-full border-2 transition-transform hover:scale-105"
                                  style={{
                                    backgroundColor: swatch.hex,
                                    borderColor: active ? '#6CC4F5' : 'rgba(255,255,255,0.22)',
                                    boxShadow: active ? '0 0 0 2px rgba(108,196,245,0.45)' : undefined,
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Barba
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {BEARD_STYLE_OPTIONS.map((opt) => {
                              const active = currentAppearance.beardStyle === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateAppearance({ beardStyle: opt.id })}
                                  className={`rounded px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ABA 3: ACESSÓRIOS */}
                    {coachTab === 'acessorios' && (
                      <div className="space-y-4">
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Óculos
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {GLASSES_OPTIONS.map((opt) => {
                              const active = (currentAppearance.glasses ?? 'nenhum') === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateAppearance({ glasses: opt.id })}
                                  className={`rounded px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Tatuagens
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {TATTOO_STYLE_OPTIONS.map((opt) => {
                              const active = (currentAppearance.tattooStyle ?? 'nenhuma') === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateAppearance({ tattooStyle: opt.id })}
                                  className={`rounded px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                          {currentAppearance.outfit !== 'polo' &&
                            (currentAppearance.tattooStyle ?? 'nenhuma') !== 'nenhuma' &&
                            currentAppearance.tattooStyle !== 'mangas_e_pescoco' && (
                              <p className="mt-1 text-[10px] text-[#8FA7C4]">
                                Dica: mangas visíveis com traje Polo na aba Traje.
                              </p>
                            )}
                        </div>

                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Porte Físico
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {BODY_TYPE_OPTIONS.map((opt) => {
                              const active = currentAppearance.bodyType === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateAppearance({ bodyType: opt.id })}
                                  className={`rounded px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ABA 4: TRAJE */}
                    {coachTab === 'traje' && (
                      <div className="space-y-4">
                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Roupa
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {OUTFIT_25D_OPTIONS.map((opt) => {
                              const active = currentAppearance.outfit === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => handleUpdateAppearance({ outfit: opt.id })}
                                  className={`rounded px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Cor do Traje
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {OUTFIT_COLOR_OPTIONS.map((opt) => {
                              const active = (currentAppearance.outfitColor ?? '') === opt.value;
                              const swatchHex = opt.hex || selectedClub.colors.primary;
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() =>
                                    handleUpdateAppearance({
                                      outfitColor: opt.value || undefined,
                                    })
                                  }
                                  className={`focus-ring inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  <span
                                    className="h-3 w-3 rounded-full border border-white/30"
                                    style={{ backgroundColor: swatchHex }}
                                  />
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                            Cor do Detalhe / Gravata
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {ACCENT_COLOR_OPTIONS.map((opt) => {
                              const active = (currentAppearance.accentColor ?? '') === opt.value;
                              const swatchHex = opt.hex || selectedClub.colors.primary;
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() =>
                                    handleUpdateAppearance({
                                      accentColor: opt.value || undefined,
                                    })
                                  }
                                  className={`focus-ring inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'bg-[#6CC4F5] text-[#09111E]'
                                      : 'border border-white/15 bg-[#0B1220] text-[#D9E2EA] hover:border-white/35'
                                  }`}
                                >
                                  <span
                                    className="h-3 w-3 rounded-full border border-white/30"
                                    style={{ backgroundColor: swatchHex }}
                                  />
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="coach-nat-select" className="block text-xs font-semibold">
                    Nacionalidade
                  </label>
                  <select
                    id="coach-nat-select"
                    value={coachDraft.nationality}
                    onChange={(e) => onChangeCoach({ ...coachDraft, nationality: e.target.value })}
                    className="stadium-panel-alt focus-ring mt-1.5 w-full px-3 py-2 text-sm"
                  >
                    <option value="Brasil">Brasil</option>
                    <option value="Argentina">Argentina</option>
                    <option value="Portugal">Portugal</option>
                    <option value="Uruguai">Uruguai</option>
                    <option value="Espanha">Espanha</option>
                    <option value="Itália">Itália</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="coach-fav-club-select" className="block text-xs font-semibold">
                    Time do Coração <span className="font-normal text-[#9EB2C9]">(opcional)</span>
                  </label>
                  <select
                    id="coach-fav-club-select"
                    value={coachDraft.favoriteClubId ?? ''}
                    onChange={(e) =>
                      onChangeCoach({
                        ...coachDraft,
                        favoriteClubId: e.target.value || undefined,
                      })
                    }
                    className="stadium-panel-alt focus-ring mt-1.5 w-full px-3 py-2 text-sm"
                  >
                    <option value="">Nenhum / Profissional neutro</option>
                    {allAvailableClubs.map((club) => (
                      <option key={club.id} value={club.id}>
                        {club.name} ({club.state})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold">Filosofia tática inicial</span>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(
                    [
                      { id: 'ofensivo', label: 'Ofensivo', desc: 'Posse de bola e pressão alta' },
                      { id: 'equilibrado', label: 'Equilibrado', desc: 'Controle de meio-campo' },
                      { id: 'contra-ataque', label: 'Contra-ataque', desc: 'Defesa sólida e transição rápida' },
                    ] as const
                  ).map((item) => {
                    const active = coachDraft.philosophy === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangeCoach({ ...coachDraft, philosophy: item.id })}
                        className="stadium-panel-alt focus-ring p-3 text-left"
                        style={active ? { borderColor: '#6CC4F5', boxShadow: '0 0 0 1px #6CC4F5' } : undefined}
                      >
                        <div className="text-xs font-bold">{item.label}</div>
                        <div className="mt-0.5 text-xs text-[#9EB2C9]">{item.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="btn-action focus-ring touch-target w-full rounded-[6px] px-5 py-3 text-sm font-bold"
              >
                Revisar Resumo da Carreira (Etapa 6/6)
              </button>
            </form>
          </div>
        </div>
      )}

      {/* STEP 6: SUMMARY */}
      {step === 'summary' && selectedClub && (
        <div className="mx-auto max-w-2xl px-4 py-7 sm:px-6">
          <div className="stadium-panel cut-corner-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div className="flex items-center gap-4 min-w-0">
                <ClubCrest
                  shortName={selectedClub.shortName}
                  colors={selectedClub.colors}
                  pattern={selectedClub.badgePattern}
                  tier={selectedClub.tier}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#6CC4F5]">
                    {selectedLeague?.name} · {DATA_PROFILE_LABELS[activeDataProfile]}
                  </div>
                  <h2 className="truncate font-display text-2xl font-bold uppercase text-white">
                    {selectedClub.name}
                  </h2>
                  <p className="truncate text-xs text-[#9EB2C9]">
                    {selectedClub.city}/{selectedClub.state} · {selectedClub.stadium}
                  </p>
                </div>
              </div>

              {/* Ficha tipográfica limpa do técnico (sem avatar estático 2.5D) */}
              <div
                className="flex flex-col items-start rounded-[10px] border border-white/10 bg-[#0D182A]/85 px-3.5 py-2.5 sm:items-end"
                style={{ borderLeft: `3px solid ${selectedClub.colors.primary}` }}
              >
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9EB2C9]">
                  Treinador
                </span>
                <span className="mt-0.5 text-sm font-bold text-white">
                  {coachDraft.name}
                </span>
                <span className="mt-0.5 text-[11px] font-medium text-[#6CC4F5]">
                  {coachDraft.nationality} ·{' '}
                  {coachDraft.philosophy === 'ofensivo'
                    ? 'Ofensivo'
                    : coachDraft.philosophy === 'contra-ataque'
                      ? 'Contra-ataque'
                      : 'Equilibrado'}
                </span>
              </div>
            </div>

            <dl className="mt-5 divide-y divide-white/10 text-xs">
              <div className="flex justify-between py-2.5">
                <dt className="text-[#9EB2C9]">Modo de carreira</dt>
                <dd className="font-bold text-[#FFC53D]">
                  {careerMode === 'dual'
                    ? `Carreira Dupla (${selectedClub.shortName} + ${selectedNationalTeam?.name})`
                    : careerMode === 'national'
                      ? `Seleção Nacional (${selectedNationalTeam?.name})`
                      : careerMode === 'free'
                        ? 'Carreira Livre'
                        : 'Treinador de Clube'}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#9EB2C9]">Treinador contratado</dt>
                <dd className="font-bold">
                  {coachDraft.name} ({coachDraft.nationality})
                </dd>
              </div>
              {favoriteClubName && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#9EB2C9]">Time do coração</dt>
                  <dd className="font-semibold text-[#6CC4F5]">{favoriteClubName}</dd>
                </div>
              )}
              <div className="flex justify-between py-2.5">
                <dt className="text-[#9EB2C9]">Orçamento inicial</dt>
                <dd className="font-bold tabular-nums text-[#4ADE80]">{formatCurrencyShortBRL(selectedClub.budget)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#9EB2C9]">Objetivo principal</dt>
                <dd className="font-bold">Terminar entre os {targetRank} primeiros</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#9EB2C9]">Motor de simulação</dt>
                <dd className="font-semibold text-[#6CC4F5]">
                  Simulação 2D ao vivo · Estatísticas xG/xA · Seleções e Prêmios
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onConfirmCareer}
              className="btn-confirm focus-ring touch-target mt-6 w-full rounded-[6px] px-5 py-3 text-sm font-bold"
            >
              Assinar Contrato e Iniciar Carreira
            </button>
          </div>
        </div>
      )}
      </main>
    </div>
  );
}
