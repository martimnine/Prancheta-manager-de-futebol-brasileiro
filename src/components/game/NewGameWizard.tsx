import React, { Suspense, useMemo, useState } from 'react';
import {
  AlertTriangleIcon,
  CheckMarkIcon,
  RefreshCycleIcon,
  ShuffleSortIcon,
} from './PranchetaIcons';
import { NATIONAL_TEAM_SEEDS } from '../../data/packs/privateRealCatalog';
import type { DataPack, DataProfileId } from '../../data/packs/types';
import { loadPrivateDataPack } from '../../data/packs/storage';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../../data/seed/clubs';
import { DATA_PROFILE_LABELS, GAME_TITLE } from '../../game/constants';
import { FICTIONAL_NATIONAL_TEAM_SEEDS } from '../../game/nationalTeamsEngine';
import { formatCurrencyShortBRL } from '../../game/simulationLoop';
import { DEFAULT_COACH_APPEARANCE } from './coachAppearance';
export { DEFAULT_COACH_APPEARANCE } from './coachAppearance';
import type { CareerMode, CoachAppearance, CoachProfile, RegionId } from '../../game/types';
import { ClubCrest } from './ClubCrest';

const LazyCoach3DPreview = React.lazy(() =>
  import('./Coach3DPreview').then((m) => ({ default: m.Coach3DPreview }))
);

export type WizardStepId =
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
  onChangeCareerMode: (mode: CareerMode) => void;
  onChangeRegion: (region: RegionId) => void;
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

interface RegionOption {
  id: RegionId;
  title: string;
  desc: string;
  badge: string;
}

/** O universo fictício só tem clubes brasileiros: as outras regiões gerariam o mesmo mundo. */
const FICTIONAL_REGION_OPTIONS: readonly RegionOption[] = [
  {
    id: 'brasil',
    title: 'Brasil',
    desc: 'Série A (20) + Série B (12) + Série C (12) + Série D (12), Estaduais, Copa Nacional e Seleções Fictícias.',
    badge: '56 clubes · 4 divisões',
  },
];

const PRIVATE_2026_REGION_OPTIONS: readonly RegionOption[] = [
  {
    id: 'brasil',
    title: 'Brasil',
    desc: 'Catálogo brasileiro da edição 2026, com as quatro divisões e competições previstas para a região.',
    badge: '56 clubes · 4 divisões',
  },
  {
    id: 'america_sul',
    title: 'América do Sul (CONMEBOL)',
    desc: 'Recorte 2026 com clubes brasileiros, argentinos e continentais, sem ligas europeias.',
    badge: '32 clubes · 3 competições',
  },
  {
    id: 'europa',
    title: 'Europa Elite',
    desc: 'Catálogo 2026 das cinco ligas nacionais de elite da Europa, sem clubes de outras regiões.',
    badge: '30 clubes · 5 competições',
  },
  {
    id: 'mundo',
    title: 'Mundo Completo',
    desc: 'Universo canônico 2026 que combina Brasil, América do Sul e Europa Elite, com 12 seleções.',
    badge: '98 clubes · 11 competições',
  },
];

const PRIVATE_2027_REGION_OPTIONS: readonly RegionOption[] = [
  {
    id: 'brasil',
    title: 'Brasil',
    desc: 'Dispute as quatro divisões nacionais: Série A (20 clubes), Série B (20), Série C (24) e Série D (54), com clubes de todo o Brasil.',
    badge: '118 clubes · 4 divisões',
  },
  {
    id: 'america_sul',
    title: 'América do Sul (CONMEBOL)',
    desc: 'Encare a Série A do Brasileirão e a Liga Argentina completa, além de seis clubes tradicionais do futebol continental. Sem ligas europeias.',
    badge: '56 clubes · 3 competições',
  },
  {
    id: 'europa',
    title: 'Europa Elite',
    desc: 'Jogue nas cinco grandes ligas: Premier League, La Liga, Serie A, Bundesliga e Ligue 1, com todos os seus clubes.',
    badge: '96 clubes · 5 competições',
  },
  {
    id: 'mundo',
    title: 'Mundo Completo',
    desc: 'Reúna as divisões brasileiras, as ligas sul-americanas e as cinco grandes ligas europeias em um só universo, com 250 clubes e 12 seleções.',
    badge: '250 clubes · 11 competições',
  },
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
  onChangeCareerMode,
  onChangeRegion,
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

  // Use the exact regional DataPack supplied by the app; only fall back to the local private catalog when needed.
  const effectiveDataPack = useMemo<DataPack | null>(() => {
    if (activeDataPack && activeDataPack.clubs.length >= 2 && activeDataPack.competitions.length >= 1) {
      return activeDataPack;
    }
    if (activeDataProfile !== 'private-real') return null;
    return loadPrivateDataPack(regionId);
  }, [activeDataProfile, activeDataPack, regionId]);

  const hasDataPack = Boolean(effectiveDataPack);

  const regionOptions =
    activeDataProfile !== 'private-real'
      ? effectiveDataPack?.season === 2027
        ? PRIVATE_2027_REGION_OPTIONS
        : FICTIONAL_REGION_OPTIONS
      : effectiveDataPack?.season === 2027
        ? PRIVATE_2027_REGION_OPTIONS
        : PRIVATE_2026_REGION_OPTIONS;

  const availableLeagues = useMemo(() => {
    if (hasDataPack && effectiveDataPack) {
      const leagueComps = effectiveDataPack.competitions.filter((c) => c.type === 'league');
      const list = (leagueComps.length > 0 ? leagueComps : effectiveDataPack.competitions).map((comp) => {
        const clubCount =
          comp.clubIds?.length ??
          effectiveDataPack.clubs.filter((c) => c.competitionId === comp.id || c.leagueId === comp.id).length;
        const sampleClub = effectiveDataPack.clubs.find(
          (c) => c.competitionId === comp.id || c.leagueId === comp.id
        );
        return {
          id: comp.id,
          country: sampleClub?.country ?? 'Brasil',
          name: comp.name,
          shortName: comp.shortName ?? comp.name,
          tier: (comp.tier ?? 1) as 1 | 2 | 3 | 4,
          clubCount: Math.max(clubCount, effectiveDataPack.clubs.length > 0 ? clubCount : 0),
          description: `${effectiveDataPack.name} · ${clubCount} clubes prontos com elenco nomeado e notas derivadas.`,
        };
      });
      if (list.length > 0) return list;
    }
    return LEAGUE_TEMPLATES;
  }, [hasDataPack, effectiveDataPack]);

  const selectedLeague =
    availableLeagues.find((l) => l.id === selectedLeagueId) ?? availableLeagues[0];

  const leagueClubs = useMemo(() => {
    if (hasDataPack && effectiveDataPack) {
      const matched = effectiveDataPack.clubs.filter(
        (c) =>
          c.competitionId === selectedLeague?.id ||
          c.leagueId === selectedLeague?.id ||
          availableLeagues.length === 1
      );
      const source = matched.length > 0 ? matched : effectiveDataPack.clubs;
      const playersByClub = new Map<string, typeof effectiveDataPack.players>();
      for (const p of effectiveDataPack.players) {
        if (!p.clubId) continue;
        const list = playersByClub.get(p.clubId);
        if (list) list.push(p);
        else playersByClub.set(p.clubId, [p]);
      }
      return source.map((c) => {
        const clubPlayers = playersByClub.get(c.id) ?? [];
        const keyPlayers = [...clubPlayers].sort((a, b) => b.overall - a.overall).slice(0, 4);
        return {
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
          keyPlayers,
        };
      });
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
  }, [hasDataPack, effectiveDataPack, selectedLeague, availableLeagues.length]);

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
      hasDataPack && effectiveDataPack
        ? effectiveDataPack.clubs.map((c) => ({ id: c.id, name: c.name, state: c.state }))
        : CLUB_TEMPLATES.map((c) => ({ id: c.id, name: c.name, state: c.state }));
    return [...raw].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [hasDataPack, effectiveDataPack]);

  const favoriteClubName = useMemo(() => {
    if (!coachDraft.favoriteClubId) return null;
    return allAvailableClubs.find((c) => c.id === coachDraft.favoriteClubId)?.name ?? null;
  }, [allAvailableClubs, coachDraft.favoriteClubId]);

  const availableNationalTeams = useMemo(() => {
    if (effectiveDataPack?.nationalTeams && effectiveDataPack.nationalTeams.length > 0) {
      return effectiveDataPack.nationalTeams;
    }
    return activeDataProfile === 'fictional' ? FICTIONAL_NATIONAL_TEAM_SEEDS : NATIONAL_TEAM_SEEDS;
  }, [activeDataProfile, effectiveDataPack]);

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

  const activeDatabaseName = DATA_PROFILE_LABELS[activeDataProfile];
  const careerFormatOptions = [
    {
      id: 'club' as CareerMode,
      title: 'Treinador de Clube',
      tag: 'CLÁSSICO',
      tagHighlight: false,
      desc: 'Comande um clube em ligas nacionais, estaduais, Copa do Brasil e torneios continentais.',
      footer: 'MERCADO E FINANÇAS · TEMPORADA COMPLETA',
    },
    {
      id: 'dual' as CareerMode,
      title: 'Carreira Dupla (Clube e Seleção)',
      tag: 'RECOMENDADO',
      tagHighlight: true,
      desc: 'Dirija simultaneamente seu clube e uma Seleção Nacional, administrando convocações, Data FIFA e Copa do Mundo.',
      footer: 'CLUBE E SELEÇÃO · ELIMINATÓRIAS E COPA',
    },
    {
      id: 'national' as CareerMode,
      title: 'Treinador de Seleção Nacional',
      tag: 'INTERNACIONAL',
      tagHighlight: false,
      desc: 'Foque nas convocações de 23 atletas, amistosos internacionais, torneios continentais e Copa do Mundo.',
      footer: 'LISTA DE 23 ATLETAS · RANKING FIFA',
    },
    {
      id: 'free' as CareerMode,
      title: 'Carreira Livre',
      tag: 'LIVRE',
      tagHighlight: false,
      desc: 'Comece no clube escolhido com liberdade para aceitar convites de seleções ou mudar de projeto ao fim da época.',
      footer: 'CONVITES DINÂMICOS · SEM RESTRIÇÕES',
    },
  ] as const;

  const firstWordsQuote =
    coachDraft.philosophy === 'ofensivo'
      ? '“Chego para propor o jogo, pressionar alto e fazer o torcedor se orgulhar de um time corajoso em qualquer estádio.”'
      : coachDraft.philosophy === 'contra-ataque'
        ? '“Vamos montar um time compacto, letal na transição e competitivo em cada bola dividida. Organização ganha campeonato.”'
        : '“Chego com respeito à história do clube e foco total no trabalho diário. Nossa equipe vai competir em cada bola.”';

  const philosophyLabel =
    coachDraft.philosophy === 'ofensivo'
      ? 'Ofensivo'
      : coachDraft.philosophy === 'contra-ataque'
        ? 'Contra-ataque'
        : 'Equilibrado';

  const handleHeaderAdvance = () => {
    if (step === 'coach') {
      if (coachDraft.name.trim().length < 2) {
        setNameError('Informe o nome do treinador (mínimo 2 caracteres).');
        return;
      }
      setNameError(null);
      onNextStep();
      return;
    }
    onNextStep();
  };

  const sheetMaxWidth =
    step === 'club'
      ? 'max-w-[1180px]'
      : step === 'summary'
        ? 'max-w-[880px]'
        : 'max-w-[1040px]';

  const headerCtaLabel =
    step === 'club' && selectedClub
      ? careerMode === 'national'
        ? `AVANÇAR COM ${selectedNationalTeam?.shortName ?? 'SELEÇÃO'}`
        : `AVANÇAR COM ${selectedClub.shortName}`
      : step === 'coach'
        ? 'AVANÇAR'
        : 'CONTINUAR';

  return (
    <div
      className="relative flex min-h-[100dvh] items-center justify-center overflow-x-hidden p-3 sm:p-6 md:p-8 [@media(orientation:landscape)_and_(max-height:540px)]:p-2"
      style={{ backgroundColor: '#0A0D0B', color: '#1A1A1A' }}
    >
      {/* Fundo: Mesa de madeira escura do treinador com vinheta suave */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <img
          src="/assets/aistudio/mesa_treinador_start.jpg"
          alt=""
          className="h-full w-full scale-[1.01] object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 84% 66% at 50% 42%, rgba(0, 0, 0, 0.28) 0%, rgba(0, 0, 0, 0.68) 70%, rgba(0, 0, 0, 0.90) 100%)',
          }}
        />
      </div>

      {/* Folha Central de Jornal Envelhecida (#E8DFCE) */}
      <article
        className={`newsprint-frontpage relative z-10 w-full ${sheetMaxWidth} border border-[#1A1A1A]/30 px-5 py-5 sm:px-8 sm:py-6 md:px-10 md:py-7 [@media(orientation:landscape)_and_(max-height:540px)]:px-4 [@media(orientation:landscape)_and_(max-height:540px)]:py-3`}
      >
        {/* Cabeçalho 3 colunas */}
        <header className="grid grid-cols-[auto_1fr_auto] items-center gap-3 pb-4 [@media(orientation:landscape)_and_(max-height:540px)]:pb-2">
          <button
            type="button"
            onClick={onBack}
            className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 border border-[#1A1A1A]/45 bg-transparent px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-widest text-[#1A1A1A] transition-colors hover:border-[#1A1A1A] hover:bg-[#1A1A1A]/8 active:scale-[0.98]"
          >
            <span aria-hidden="true">←</span>
            <span>VOLTAR</span>
          </button>

          <div className="min-w-0 text-center">
            <h1 className="font-display truncate text-xl font-extrabold uppercase leading-tight tracking-[-0.01em] text-[#1A1A1A] sm:text-2xl md:text-[28px]">
              {GAME_TITLE} · {stepMeta[step].title}
            </h1>
            <p className="mt-0.5 truncate text-[11px] font-medium text-[#1A1A1A]/75 sm:text-xs">
              {stepMeta[step].sub}
            </p>
          </div>

          {step === 'summary' ? (
            <span className="inline-flex min-h-[34px] items-center border border-[#1A1A1A]/40 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/75">
              CONTRATO FINAL
            </span>
          ) : (
            <button
              type="button"
              disabled={!canAdvance}
              onClick={handleHeaderAdvance}
              className="focus-ring inline-flex min-h-[38px] items-center gap-2 bg-[#1A1A1A] px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-[#E8DFCE] transition-colors hover:bg-[#C0392B] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span>{headerCtaLabel}</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
        </header>

        {/* Barra de Progresso Segmentada (6 etapas) + Filete Duplo */}
        <div className="newsprint-double-rule mb-5 pb-3.5 [@media(orientation:landscape)_and_(max-height:540px)]:mb-3 [@media(orientation:landscape)_and_(max-height:540px)]:pb-2">
          <div
            className="grid grid-cols-6 gap-2"
            aria-label={`Progresso: etapa ${stepMeta[step].num} de 6`}
          >
            {(['career_type', 'country', 'league', 'club', 'coach', 'summary'] as WizardStepId[]).map(
              (sid, i) => (
                <div
                  key={sid}
                  className="h-[3px] transition-colors"
                  style={{
                    backgroundColor:
                      i + 1 <= stepMeta[step].num ? '#C0392B' : 'rgba(26, 26, 26, 0.16)',
                  }}
                />
              )
            )}
          </div>
        </div>

        {/* ETAPA 1: TIPO DE CARREIRA */}
        {step === 'career_type' && (
          <>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                  NOVA JORNADA
                </p>
                <h2 className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#1A1A1A] sm:text-3xl">
                  ESCOLHA SEU FORMATO DE CARREIRA
                </h2>
              </div>
              <span className="border border-[#1A1A1A]/35 bg-[#1A1A1A]/[0.03] px-2.5 py-1 text-[11px] text-[#1A1A1A]/80">
                Base ativa: <strong className="font-bold text-[#1A1A1A]">{activeDatabaseName}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 border-t border-b border-[#1A1A1A]/25 sm:grid-cols-2">
              {careerFormatOptions.map((opt, idx) => {
                const isComingSoon = opt.id === 'national';
                const active = !isComingSoon && careerMode === opt.id;
                const isLeft = idx % 2 === 0;
                const isTop = idx < 2;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isComingSoon}
                    aria-pressed={active}
                    onClick={() => {
                      if (!isComingSoon) onChangeCareerMode(opt.id);
                    }}
                    className={`focus-ring group relative flex flex-col justify-between p-5 text-left transition-colors sm:p-6 ${
                      isComingSoon
                        ? 'cursor-not-allowed bg-[#1A1A1A]/[0.03] opacity-60'
                        : active
                          ? 'z-10 bg-[#DFD3C0]/80 ring-1 ring-[#1A1A1A]'
                          : 'bg-transparent hover:bg-[#1A1A1A]/[0.04]'
                    } ${!active && isLeft ? 'sm:border-r sm:border-[#1A1A1A]/20' : ''} ${
                      !active && isTop ? 'border-b border-[#1A1A1A]/20' : ''
                    } ${!active && !isTop ? 'border-t border-[#1A1A1A]/20 sm:border-t-0' : ''}`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className="text-[10px] font-bold uppercase tracking-[0.14em]"
                          style={{
                            color: isComingSoon
                              ? 'rgba(26, 26, 26, 0.52)'
                              : opt.tagHighlight
                                ? '#C0392B'
                                : 'rgba(26, 26, 26, 0.62)',
                          }}
                        >
                          {isComingSoon ? 'EM BREVE · USE CARREIRA DUPLA' : opt.tag}
                        </span>
                        {active && (
                          <span
                            aria-label="Selecionado"
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] bg-[#C0392B] text-[#E8DFCE]"
                          >
                            <CheckMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <h3 className="font-display mt-1.5 text-xl font-extrabold uppercase leading-tight tracking-[-0.01em] text-[#1A1A1A] sm:text-[22px]">
                        {opt.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#1A1A1A]/80 sm:text-[13px]">
                        {opt.desc}
                      </p>
                    </div>
                    <div className="mt-5 border-t border-[#1A1A1A]/15 pt-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1A1A1A]/60">
                      {opt.footer}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* ETAPA 2: PAÍS E REGIÃO */}
        {step === 'country' && (
          <>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                  ETAPA 2 · REGIÃO
                </p>
                <h2 className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#1A1A1A] sm:text-3xl">
                  SELECIONE A REGIÃO ESPORTIVA
                </h2>
              </div>
              <span className="border border-[#1A1A1A]/35 bg-[#1A1A1A]/[0.03] px-2.5 py-1 text-[11px] text-[#1A1A1A]/80">
                Base ativa: <strong className="font-bold text-[#1A1A1A]">{activeDatabaseName}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 border-t border-b border-[#1A1A1A]/25 sm:grid-cols-2">
              {regionOptions.map((reg, idx) => {
                const active = regionId === reg.id;
                const isLeft = idx % 2 === 0;
                const isTop = idx < 2;
                return (
                  <button
                    key={reg.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeRegion(reg.id)}
                    className={`focus-ring group relative flex flex-col justify-between p-5 text-left transition-colors sm:p-6 ${
                      active
                        ? 'z-10 bg-[#DFD3C0]/80 ring-1 ring-[#1A1A1A]'
                        : 'bg-transparent hover:bg-[#1A1A1A]/[0.04]'
                    } ${!active && isLeft ? 'sm:border-r sm:border-[#1A1A1A]/20' : ''} ${
                      !active && isTop ? 'border-b border-[#1A1A1A]/20' : ''
                    } ${!active && !isTop ? 'border-t border-[#1A1A1A]/20 sm:border-t-0' : ''}`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-xl font-extrabold uppercase leading-tight tracking-[-0.01em] text-[#1A1A1A] sm:text-[22px]">
                          {reg.title}
                        </h3>
                        {active && (
                          <span
                            aria-label="Selecionado"
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] bg-[#C0392B] text-[#E8DFCE]"
                          >
                            <CheckMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#1A1A1A]/80 sm:text-[13px]">
                        {reg.desc}
                      </p>
                    </div>
                    <div className="mt-5 border-t border-[#1A1A1A]/15 pt-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] tabular-nums text-[#1A1A1A]/65">
                      {reg.badge.toUpperCase()}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* ETAPA 3: LIGA PRINCIPAL */}
        {step === 'league' && (
          <>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                  ETAPA 3 · LIGA
                </p>
                <h2 className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#1A1A1A] sm:text-3xl">
                  SELECIONE A LIGA PRINCIPAL
                </h2>
              </div>
              <span className="border border-[#1A1A1A]/35 bg-[#1A1A1A]/[0.03] px-2.5 py-1 text-[11px] text-[#1A1A1A]/80">
                Base ativa: <strong className="font-bold text-[#1A1A1A]">{activeDatabaseName}</strong>
              </span>
            </div>

            <div className="border-t border-b border-[#1A1A1A]/25">
              {availableLeagues.length === 0 ? (
                <div className="space-y-3 p-6 text-center">
                  <AlertTriangleIcon className="mx-auto h-7 w-7 text-[#C0392B]" aria-hidden />
                  <div className="font-display text-lg font-extrabold uppercase text-[#1A1A1A]">
                    Nenhuma liga encontrada neste pacote.
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeRegion('brasil')}
                    className="focus-ring inline-flex items-center gap-1.5 bg-[#1A1A1A] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#E8DFCE] transition-colors hover:bg-[#C0392B]"
                  >
                    <RefreshCycleIcon className="h-3.5 w-3.5" aria-hidden />
                    <span>Recarregar Ligas do Brasil</span>
                  </button>
                </div>
              ) : (
                availableLeagues.map((league, idx) => {
                  const active = league.id === selectedLeague?.id;
                  return (
                    <button
                      key={league.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectLeague(league.id)}
                      className={`focus-ring group flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors sm:px-6 sm:py-5 ${
                        active
                          ? 'relative z-10 bg-[#DFD3C0]/80 ring-1 ring-[#1A1A1A]'
                          : 'bg-transparent hover:bg-[#1A1A1A]/[0.04]'
                      } ${!active && idx > 0 ? 'border-t border-[#1A1A1A]/20' : ''}`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-display text-xl font-extrabold uppercase leading-tight tracking-[-0.01em] text-[#1A1A1A] sm:text-[22px]">
                            {league.name}
                          </span>
                          <span className="border border-[#C0392B]/40 bg-[#C0392B]/[0.05] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] tabular-nums text-[#C0392B]">
                            {league.clubCount} CLUBES · {league.country.toUpperCase()}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#1A1A1A]/75 sm:text-[13px]">
                          {league.description}
                        </p>
                      </div>
                      {active && (
                        <span
                          aria-label="Selecionada"
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] bg-[#C0392B] text-[#E8DFCE]"
                        >
                          <CheckMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* ETAPA 4: ESCOLHA DO CLUBE (2 Colunas de Jornal: 65% Grade + 35% Dossiê) */}
        {step === 'club' && (
          <div className="space-y-4">
            {/* Seletor de Seleção Nacional quando modo é Carreira Dupla ou Seleção */}
            {(careerMode === 'national' || careerMode === 'dual') && (
              <section className="border border-[#1A1A1A]/30 bg-[#DFD3C0]/45 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A1A1A]/20 pb-2">
                  <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#C0392B]">
                    SELEÇÃO NACIONAL ({availableNationalTeams.length} DISPONÍVEIS)
                  </h2>
                  <span className="text-[11px] font-bold text-[#1A1A1A]">
                    Selecionada: {selectedNationalTeam?.name}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {availableNationalTeams.map((nt, idx) => {
                    const active = nt.id === selectedNationalTeam?.id;
                    return (
                      <button
                        key={nt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectNationalTeam(nt.id)}
                        className={`focus-ring border p-2 text-left text-xs transition-colors ${
                          active
                            ? 'border-[#1A1A1A] bg-[#DFD3C0] ring-1 ring-[#1A1A1A]'
                            : 'border-[#1A1A1A]/20 bg-transparent hover:bg-[#1A1A1A]/[0.05]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-bold tabular-nums">
                          <span className="text-[#C0392B]">#{idx + 1}</span>
                          <span className="text-[#1A1A1A]/60">{nt.confederation}</span>
                        </div>
                        <div className="mt-0.5 truncate font-bold text-[#1A1A1A]">{nt.name}</div>
                        <div className="text-[10px] tabular-nums text-[#1A1A1A]/65">
                          {nt.rankingPoints} pts FIFA
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Coluna Principal (~65% — 8/12) */}
              <div className="space-y-3.5 lg:col-span-8">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                    ETAPA 4 · CLUBE
                  </p>
                  <h2 className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#1A1A1A] sm:text-[28px]">
                    SELECIONE O SEU CLUBE
                  </h2>
                </div>

                {/* Busca + 6 Filtros */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={clubSearch}
                    onChange={(e) => setClubSearch(e.target.value)}
                    placeholder="Buscar clube, cidade ou estado..."
                    aria-label="Buscar clube, cidade ou estado"
                    className="focus-ring min-h-[34px] min-w-[200px] flex-1 border border-[#1A1A1A]/40 bg-[#F4EFE6]/60 px-3 py-1.5 text-xs text-[#1A1A1A] placeholder:text-[#1A1A1A]/45"
                  />
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        ['all', 'TODOS'],
                        ['easy', 'GIGANTES'],
                        ['hard', 'DESAFIO'],
                        ['youth', 'BASE FORTE'],
                        ['crisis', 'EM CRISE'],
                        ['promoted', 'ACESSO'],
                      ] as const
                    ).map(([fid, label]) => {
                      const isActive = clubFilter === fid;
                      return (
                        <button
                          key={fid}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setClubFilter(fid)}
                          className={`focus-ring min-h-[34px] border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] transition-colors ${
                            isActive
                              ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                              : 'border-[#1A1A1A]/30 bg-transparent text-[#1A1A1A]/80 hover:border-[#1A1A1A] hover:bg-[#1A1A1A]/[0.06]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Grade 3 colunas de clubes */}
                {filteredClubs.length === 0 ? (
                  <div className="space-y-2 border border-[#1A1A1A]/25 p-6 text-center text-xs">
                    <div className="font-bold text-[#1A1A1A]">
                      Nenhum clube corresponde ao filtro atual.
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setClubSearch('');
                        setClubFilter('all');
                      }}
                      className="focus-ring bg-[#1A1A1A] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E8DFCE] hover:bg-[#C0392B]"
                    >
                      Limpar filtros
                    </button>
                  </div>
                ) : (
                  <div className="game-scrollbar grid max-h-[480px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredClubs.map((club) => {
                      const active = club.id === selectedClub?.id;
                      const diffLabel = club.difficultyLabel ?? 'Média';
                      const isHard = diffLabel.toLowerCase().includes('dif');
                      return (
                        <button
                          key={club.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSelectClub(club.id)}
                          className={`focus-ring relative flex flex-col justify-between border p-3.5 text-left transition-colors ${
                            active
                              ? 'border-[#1A1A1A] bg-[#DFD3C0]/85 ring-1 ring-[#1A1A1A]'
                              : 'border-[#1A1A1A]/25 bg-transparent hover:border-[#1A1A1A]/60 hover:bg-[#1A1A1A]/[0.04]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-display truncate text-[15px] font-extrabold uppercase leading-tight text-[#1A1A1A]">
                                {club.name}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-[#1A1A1A]/65">
                                {club.city}/{club.state} · {club.country}
                              </div>
                            </div>
                            {active && (
                              <span
                                aria-label="Selecionado"
                                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] bg-[#C0392B] text-[#E8DFCE]"
                              >
                                <CheckMarkIcon className="h-3 w-3" aria-hidden="true" />
                              </span>
                            )}
                          </div>

                          <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-[#1A1A1A]/15 pt-2 text-[11px] tabular-nums">
                            <div>
                              <div className="text-[9px] font-semibold uppercase tracking-wider text-[#1A1A1A]/55">
                                FORÇA
                              </div>
                              <div className="font-bold text-[#1A1A1A]">{club.reputation}</div>
                            </div>
                            <div>
                              <div className="text-[9px] font-semibold uppercase tracking-wider text-[#1A1A1A]/55">
                                CAIXA
                              </div>
                              <div className="truncate font-bold text-[#1A1A1A]">
                                {formatCurrencyShortBRL(club.budget)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[9px] font-semibold uppercase tracking-wider text-[#1A1A1A]/55">
                                DESAFIO
                              </div>
                              <div
                                className="font-bold"
                                style={{ color: isHard ? '#C0392B' : '#1A1A1A' }}
                              >
                                {diffLabel}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Coluna Lateral (~35% — Dossiê do Clube) */}
              {selectedClub && (
                <aside
                  aria-label="Dossiê do clube selecionado"
                  className="border-t border-[#1A1A1A]/25 pt-4 lg:col-span-4 lg:border-t-0 lg:border-l lg:border-[#1A1A1A]/25 lg:pt-0 lg:pl-6"
                >
                  <div className="flex items-start justify-between gap-3 border-b-2 border-[#1A1A1A] pb-3.5">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                        {selectedLeague?.shortName ?? 'SÉRIE A'}
                      </div>
                      <h3 className="font-display mt-0.5 text-2xl font-extrabold uppercase leading-tight text-[#1A1A1A]">
                        {selectedClub.name}
                      </h3>
                      <div className="mt-0.5 text-xs text-[#1A1A1A]/70">
                        {selectedClub.stadium} ({selectedClub.stadiumCapacity.toLocaleString('pt-BR')} lugares)
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-center gap-1 border border-[#1A1A1A] bg-[#F4EFE6]/70 px-2.5 py-1.5">
                      <ClubCrest
                        shortName={selectedClub.shortName}
                        colors={selectedClub.colors}
                        pattern={selectedClub.badgePattern}
                        shape={selectedClub.badgeShape}
                        tier={selectedClub.tier}
                        size="sm"
                      />
                      <span className="font-display text-[11px] font-extrabold uppercase leading-none text-[#1A1A1A]">
                        {selectedClub.shortName}
                      </span>
                    </div>
                  </div>

                  <dl className="divide-y divide-[#1A1A1A]/15 text-xs">
                    <div className="flex items-baseline justify-between gap-2 py-2.5">
                      <dt className="text-[#1A1A1A]/70">Orçamento de caixa</dt>
                      <dd className="font-bold tabular-nums text-[#1A1A1A]">
                        {formatCurrencyShortBRL(selectedClub.budget)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 py-2.5">
                      <dt className="text-[#1A1A1A]/70">Reputação / Torcida</dt>
                      <dd className="font-bold tabular-nums text-[#1A1A1A]">
                        {selectedClub.reputation}/100 · {selectedClub.fanBase}/100
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 py-2.5">
                      <dt className="text-[#1A1A1A]/70">Previsão da imprensa</dt>
                      <dd className="text-right font-bold text-[#C0392B]">
                        {selectedClub.pressForecast ?? `Top ${targetRank}`}
                      </dd>
                    </div>
                    <div className="py-2.5">
                      <dt className="text-[#1A1A1A]/70">Projeto da diretoria</dt>
                      <dd className="mt-1 font-semibold leading-snug text-[#1A1A1A]">
                        {selectedClub.boardProject ?? `Terminar no Top ${targetRank}`}
                      </dd>
                    </div>
                  </dl>

                  {selectedClub.keyPlayers && selectedClub.keyPlayers.length > 0 && (
                    <div className="mt-3 border-t border-[#1A1A1A]/30 pt-3">
                      <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/75">
                        DESTAQUES DO ELENCO
                      </div>
                      <ul className="mt-2 divide-y divide-[#1A1A1A]/12 text-xs">
                        {selectedClub.keyPlayers.map((kp) => (
                          <li key={kp.id} className="flex items-center justify-between py-1.5">
                            <span className="truncate font-semibold text-[#1A1A1A]">
                              {kp.name}{' '}
                              <span className="font-normal text-[#1A1A1A]/60">({kp.position})</span>
                            </span>
                            <span className="font-display ml-2 shrink-0 text-sm font-extrabold tabular-nums text-[#1A1A1A]">
                              {kp.overall}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </aside>
              )}
            </div>
          </div>
        )}

        {/* ETAPA 5: PERFIL DO TREINADOR */}
        {step === 'coach' && selectedClub && (
          <form onSubmit={handleCoachNext} className="space-y-5">
            {/* Faixa superior do Clube */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A1A1A]/25 pb-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#1A1A1A] bg-[#F4EFE6]/70">
                  <ClubCrest
                    shortName={selectedClub.shortName}
                    colors={selectedClub.colors}
                    pattern={selectedClub.badgePattern}
                    tier={selectedClub.tier}
                    size="sm"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display truncate text-xl font-extrabold uppercase leading-tight text-[#1A1A1A]">
                    {selectedClub.name}
                  </h2>
                  <p className="truncate text-xs text-[#1A1A1A]/70">
                    {selectedLeague?.name}
                    {careerMode === 'dual' && selectedNationalTeam
                      ? ` + ${selectedNationalTeam.name}`
                      : ''}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                ETAPA 5 · TREINADOR
              </span>
            </div>

            {/* Nome do Treinador */}
            <div>
              <label
                htmlFor="coach-name-input"
                className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/75"
              >
                NOME DO TREINADOR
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
                className="focus-ring mt-1.5 w-full border border-[#1A1A1A]/45 bg-[#F4EFE6]/55 px-3.5 py-2.5 text-sm font-semibold text-[#1A1A1A] placeholder:text-[#1A1A1A]/45"
              />
              {nameError && (
                <p role="alert" className="mt-1 text-xs font-bold text-[#C0392B]">
                  {nameError}
                </p>
              )}
            </div>

            {/* Aparência do Treinador (Criador 3D) */}
            <div className="space-y-3 border-t border-[#1A1A1A]/20 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-extrabold uppercase tracking-tight text-[#1A1A1A]">
                  APARÊNCIA DO TREINADOR
                </h3>
                <span className="border border-[#1A1A1A]/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/75">
                  CRIADOR DO TREINADOR
                </span>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-[290px_1fr]">
                {/* Coluna Esquerda: Viewport 3D + Aleatório */}
                <div className="flex flex-col gap-2.5">
                  <div className="overflow-hidden border border-[#1A1A1A]/50 bg-[#191C1A]">
                    <Suspense
                      fallback={
                        <div className="flex h-[300px] w-full items-center justify-center bg-[#191C1A] text-xs text-[#E8DFCE]/70">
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
                  </div>

                  <button
                    type="button"
                    onClick={handleRandomizeAppearance}
                    className="focus-ring inline-flex min-h-[38px] w-full items-center justify-center gap-2 border border-[#1A1A1A]/50 bg-transparent px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-[#1A1A1A] transition-colors hover:bg-[#1A1A1A] hover:text-[#E8DFCE]"
                  >
                    <ShuffleSortIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>ALEATÓRIO</span>
                  </button>
                </div>

                {/* Coluna Direita: 4 Abas + Controles */}
                <div className="flex flex-col gap-4">
                  <div
                    role="tablist"
                    aria-label="Categorias de aparência do treinador"
                    className="grid grid-cols-4 border border-[#1A1A1A]"
                  >
                    {COACH_CREATOR_TABS.map((tab, idx) => {
                      const active = coachTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setCoachTab(tab.id)}
                          className={`focus-ring px-2 py-2 text-[11px] font-bold uppercase tracking-wider transition-colors ${
                            idx > 0 ? 'border-l border-[#1A1A1A]/40' : ''
                          } ${
                            active
                              ? 'bg-[#1A1A1A] text-[#E8DFCE]'
                              : 'bg-transparent text-[#1A1A1A]/80 hover:bg-[#1A1A1A]/[0.07]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* ABA 1: ROSTO */}
                  {coachTab === 'rosto' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          TOM DE PELE
                        </span>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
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
                                  borderColor: active ? '#C0392B' : 'rgba(26,26,26,0.45)',
                                  boxShadow: active ? '0 0 0 2px rgba(192,57,43,0.35)' : undefined,
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          FORMATO DO ROSTO
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {FACE_SHAPE_OPTIONS.map((opt) => {
                            const active = currentAppearance.faceShape === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleUpdateAppearance({ faceShape: opt.id })}
                                className={`focus-ring border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          BOCA / EXPRESSÃO
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {MOUTH_STYLE_OPTIONS.map((opt) => {
                            const active = currentAppearance.mouthStyle === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleUpdateAppearance({ mouthStyle: opt.id })}
                                className={`focus-ring border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          OLHOS
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {EYE_STYLE_OPTIONS.map((opt) => {
                            const active = currentAppearance.eyeStyle === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleUpdateAppearance({ eyeStyle: opt.id })}
                                className={`focus-ring border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          COR DOS OLHOS
                        </span>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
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
                                  borderColor: active ? '#C0392B' : 'rgba(26,26,26,0.45)',
                                  boxShadow: active ? '0 0 0 2px rgba(192,57,43,0.35)' : undefined,
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {/* PROPORÇÕES 3D */}
                      <div className="space-y-2.5 border-t border-[#1A1A1A]/20 pt-3 sm:col-span-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                            PROPORÇÕES 3D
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
                              className="text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A]/65 underline hover:text-[#C0392B]"
                            >
                              Redefinir
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <label className="block">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[#1A1A1A]">Largura do Rosto</span>
                              <span className="text-[10px] font-bold tabular-nums text-[#C0392B]">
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
                              className="mt-1 w-full cursor-pointer accent-[#C0392B]"
                            />
                          </label>

                          <label className="block">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[#1A1A1A]">Altura da Cabeça</span>
                              <span className="text-[10px] font-bold tabular-nums text-[#C0392B]">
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
                              className="mt-1 w-full cursor-pointer accent-[#C0392B]"
                            />
                          </label>

                          <label className="block">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[#1A1A1A]">Largura dos Ombros</span>
                              <span className="text-[10px] font-bold tabular-nums text-[#C0392B]">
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
                              className="mt-1 w-full cursor-pointer accent-[#C0392B]"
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
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          ESTILO DE CABELO
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {HAIR_STYLE_OPTIONS.map((opt) => {
                            const active = currentAppearance.hairStyle === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleUpdateAppearance({ hairStyle: opt.id })}
                                className={`focus-ring border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          COR DO CABELO E BARBA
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
                                  borderColor: active ? '#C0392B' : 'rgba(26,26,26,0.45)',
                                  boxShadow: active ? '0 0 0 2px rgba(192,57,43,0.35)' : undefined,
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          BARBA
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {BEARD_STYLE_OPTIONS.map((opt) => {
                            const active = currentAppearance.beardStyle === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleUpdateAppearance({ beardStyle: opt.id })}
                                className={`focus-ring border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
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
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          ÓCULOS
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {GLASSES_OPTIONS.map((opt) => {
                            const active = (currentAppearance.glasses ?? 'nenhum') === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleUpdateAppearance({ glasses: opt.id })}
                                className={`focus-ring border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          TATUAGENS
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {TATTOO_STYLE_OPTIONS.map((opt) => {
                            const active = (currentAppearance.tattooStyle ?? 'nenhuma') === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleUpdateAppearance({ tattooStyle: opt.id })}
                                className={`focus-ring border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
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
                            <p className="mt-1.5 text-[11px] text-[#1A1A1A]/65">
                              Dica: mangas visíveis com traje Polo na aba Traje.
                            </p>
                          )}
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          PORTE FÍSICO
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {BODY_TYPE_OPTIONS.map((opt) => {
                            const active = currentAppearance.bodyType === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleUpdateAppearance({ bodyType: opt.id })}
                                className={`focus-ring border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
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
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          ROUPA
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {OUTFIT_25D_OPTIONS.map((opt) => {
                            const active = currentAppearance.outfit === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleUpdateAppearance({ outfit: opt.id })}
                                className={`focus-ring border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          COR DO TRAJE
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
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
                                className={`focus-ring inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
                                }`}
                              >
                                <span
                                  className="h-3 w-3 rounded-full border border-[#1A1A1A]/40"
                                  style={{ backgroundColor: swatchHex }}
                                />
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                          COR DO DETALHE / GRAVATA
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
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
                                className={`focus-ring inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                                  active
                                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#E8DFCE]'
                                    : 'border-[#1A1A1A]/35 bg-transparent text-[#1A1A1A] hover:border-[#1A1A1A]'
                                }`}
                              >
                                <span
                                  className="h-3 w-3 rounded-full border border-[#1A1A1A]/40"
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

            {/* Nacionalidade + Time do Coração */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#1A1A1A]/20 pt-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="coach-nat-select"
                  className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70"
                >
                  NACIONALIDADE
                </label>
                <select
                  id="coach-nat-select"
                  value={coachDraft.nationality}
                  onChange={(e) => onChangeCoach({ ...coachDraft, nationality: e.target.value })}
                  className="focus-ring mt-1.5 w-full border border-[#1A1A1A]/45 bg-[#F4EFE6]/60 px-3 py-2 text-sm font-semibold text-[#1A1A1A]"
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
                <label
                  htmlFor="coach-fav-club-select"
                  className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70"
                >
                  TIME DO CORAÇÃO <span className="font-normal normal-case">(opcional)</span>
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
                  className="focus-ring mt-1.5 w-full border border-[#1A1A1A]/45 bg-[#F4EFE6]/60 px-3 py-2 text-sm font-semibold text-[#1A1A1A]"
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

            {/* Filosofia Tática Inicial (3 colunas separadas por filetes finos) */}
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#1A1A1A]/70">
                FILOSOFIA TÁTICA INICIAL
              </span>
              <div className="mt-2 grid grid-cols-1 border border-[#1A1A1A]/30 sm:grid-cols-3">
                {(
                  [
                    { id: 'ofensivo', label: 'OFENSIVO', desc: 'Posse de bola e pressão alta' },
                    { id: 'equilibrado', label: 'EQUILIBRADO', desc: 'Controle de meio-campo' },
                    { id: 'contra-ataque', label: 'CONTRA-ATAQUE', desc: 'Defesa sólida e transição rápida' },
                  ] as const
                ).map((item, idx) => {
                  const active = coachDraft.philosophy === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeCoach({ ...coachDraft, philosophy: item.id })}
                      className={`focus-ring relative p-3.5 text-left transition-colors ${
                        active
                          ? 'z-10 bg-[#DFD3C0]/85 ring-1 ring-[#1A1A1A]'
                          : 'bg-transparent hover:bg-[#1A1A1A]/[0.04]'
                      } ${!active && idx > 0 ? 'border-t border-[#1A1A1A]/20 sm:border-t-0 sm:border-l' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display text-sm font-extrabold uppercase tracking-wide text-[#1A1A1A]">
                          {item.label}
                        </span>
                        {active && (
                          <span
                            aria-label="Selecionada"
                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] bg-[#C0392B] text-[#E8DFCE]"
                          >
                            <CheckMarkIcon className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-[#1A1A1A]/75">{item.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="focus-ring w-full bg-[#1A1A1A] px-5 py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-[#E8DFCE] transition-colors hover:bg-[#C0392B] active:scale-[0.99]"
            >
              REVISAR RESUMO DA CARREIRA (ETAPA 6/6) →
            </button>
          </form>
        )}

        {/* ETAPA 6: RESUMO DA CARREIRA (CONTRATO FINAL + FOTO P&B + PRIMEIRAS PALAVRAS) */}
        {step === 'summary' && selectedClub && (
          <div className="space-y-5">
            {/* Cabeçalho do Contrato: Clube à esquerda + Card TREINADOR à direita */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1A1A1A] pb-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center border border-[#1A1A1A] bg-[#1A1A1A] p-1">
                  <ClubCrest
                    shortName={selectedClub.shortName}
                    colors={selectedClub.colors}
                    pattern={selectedClub.badgePattern}
                    tier={selectedClub.tier}
                    size="md"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C0392B]">
                    {selectedLeague?.name} · {activeDatabaseName}
                  </div>
                  <h2 className="font-display truncate text-2xl font-extrabold uppercase leading-tight text-[#1A1A1A] sm:text-3xl">
                    {selectedClub.name}
                  </h2>
                  <p className="truncate text-xs text-[#1A1A1A]/75">
                    {selectedClub.city}/{selectedClub.state} · {selectedClub.stadium}
                  </p>
                </div>
              </div>

              <div className="border border-[#1A1A1A] bg-[#F4EFE6]/50 px-4 py-2.5 text-right">
                <span className="block text-[9px] font-bold uppercase tracking-[0.16em] text-[#1A1A1A]/65">
                  TREINADOR
                </span>
                <span className="font-display mt-0.5 block text-lg font-extrabold leading-tight text-[#1A1A1A]">
                  {coachDraft.name}
                </span>
                <span className="mt-0.5 block text-[11px] font-semibold text-[#C0392B]">
                  {coachDraft.nationality} · {philosophyLabel}
                </span>
              </div>
            </div>

            {/* Bloco Editorial 2 Colunas: Foto P&B (58%) + Primeiras Palavras (42%) */}
            <div className="grid grid-cols-1 gap-5 border-b border-[#1A1A1A]/25 pb-5 md:grid-cols-12 md:gap-0">
              {/* Coluna Esquerda (~58% — 7/12): Fotografia P&B de jornal */}
              <figure className="md:col-span-7 md:pr-6">
                <div className="overflow-hidden border border-[#1A1A1A] bg-[#1A1A1A]">
                  <img
                    src="/assets/aistudio/assinatura_contrato_pb.jpg"
                    alt="Cerimônia de assinatura do contrato na sede do clube"
                    className="h-[200px] w-full object-cover object-center grayscale contrast-[1.08] sm:h-[230px]"
                  />
                </div>
                <figcaption className="mt-2 text-[10px] font-medium tracking-[0.04em] text-[#1A1A1A]/65">
                  <strong className="uppercase tracking-[0.1em] text-[#1A1A1A]/80">
                    FOTO: REDAÇÃO ·
                  </strong>{' '}
                  Cerimônia de assinatura do contrato na sede do clube.
                </figcaption>
              </figure>

              {/* Coluna Direita (~42% — 5/12): Primeiras Palavras */}
              <div className="flex flex-col justify-center border-t border-[#1A1A1A]/25 pt-4 md:col-span-5 md:border-t-0 md:border-l md:border-[#1A1A1A]/25 md:pt-0 md:pl-6">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C0392B]">
                  PRIMEIRAS PALAVRAS
                </span>
                <blockquote
                  className="mt-2.5 text-base italic leading-relaxed text-[#1A1A1A] sm:text-[17px]"
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                >
                  {firstWordsQuote}
                </blockquote>
                <p className="mt-3 text-xs font-medium text-[#1A1A1A]/70">
                  — {coachDraft.name}, novo comandante.
                </p>
              </div>
            </div>

            {/* Tabela de Detalhes da Carreira */}
            <dl className="divide-y divide-[#1A1A1A]/18 text-xs sm:text-[13px]">
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#1A1A1A]/70">Modo de carreira</dt>
                <dd className="text-right font-bold text-[#1A1A1A]">
                  {careerMode === 'dual'
                    ? `Carreira Dupla (${selectedClub.shortName} + ${selectedNationalTeam?.name})`
                    : careerMode === 'national'
                      ? `Seleção Nacional (${selectedNationalTeam?.name})`
                      : careerMode === 'free'
                        ? 'Carreira Livre'
                        : 'Treinador de Clube'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#1A1A1A]/70">Treinador contratado</dt>
                <dd className="text-right font-bold text-[#1A1A1A]">
                  {coachDraft.name} ({coachDraft.nationality})
                </dd>
              </div>
              {favoriteClubName && (
                <div className="flex items-baseline justify-between gap-3 py-2.5">
                  <dt className="text-[#1A1A1A]/70">Time do coração</dt>
                  <dd className="text-right font-semibold text-[#1A1A1A]">{favoriteClubName}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#1A1A1A]/70">Orçamento inicial</dt>
                <dd className="text-right font-extrabold tabular-nums text-[#C0392B]">
                  {formatCurrencyShortBRL(selectedClub.budget)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#1A1A1A]/70">Objetivo principal</dt>
                <dd className="text-right font-bold text-[#1A1A1A]">
                  Terminar entre os {targetRank} primeiros
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#1A1A1A]/70">Motor de simulação</dt>
                <dd className="text-right font-medium text-[#1A1A1A]/85">
                  Simulação 2D ao vivo · Estatísticas xG/xA · Seleções e Prêmios
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onConfirmCareer}
              className="focus-ring w-full bg-[#1A1A1A] px-5 py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-[#E8DFCE] transition-colors hover:bg-[#C0392B] active:scale-[0.99]"
            >
              ASSINAR CONTRATO E INICIAR CARREIRA →
            </button>
          </div>
        )}
      </article>
    </div>
  );
}
