import type { CompetitionType } from './types';

export type TrophyMetal = 'gold' | 'silver' | 'bronze' | 'copper';

export interface TrophyCatalogEntry {
  id: string;
  competitionLabel: string;
  metal: TrophyMetal;
  modelUrl: string;
  aliases: readonly string[];
}

export interface TrophyResolveInput {
  competition?: string | null;
  title?: string | null;
  shortName?: string | null;
  competitionId?: string | null;
  type?: CompetitionType | null;
  tier?: number | null;
}

const MODEL_DIR = '/assets/models/trophies';

function entry(
  id: string,
  competitionLabel: string,
  metal: TrophyMetal,
  aliases: readonly string[],
): TrophyCatalogEntry {
  return {
    id,
    competitionLabel,
    metal,
    modelUrl: `${MODEL_DIR}/${id}.glb`,
    aliases,
  };
}

/**
 * Catálogo das competições já existentes no jogo.
 * Não inclui ligas inventadas: apenas packs, seed e torneios gerados pelo motor.
 */
export const TROPHY_CATALOG: readonly TrophyCatalogEntry[] = [
  entry('serie-a', 'Brasileirão Série A', 'gold', [
    'brasileirao serie a',
    'liga nacional serie a',
    'serie a',
    'serie-a',
    'fic27-comp-01',
    'real-br-serie-a',
    'br-serie-a',
  ]),
  entry('serie-b', 'Brasileirão Série B', 'silver', [
    'brasileirao serie b',
    'liga nacional serie b',
    'serie b',
    'serie-b',
    'fic27-comp-02',
    'real-br-serie-b',
    'br-serie-b',
  ]),
  entry('serie-c', 'Brasileirão Série C', 'bronze', [
    'brasileirao serie c',
    'liga nacional serie c',
    'serie c',
    'serie-c',
    'fic27-comp-03',
    'real-br-serie-c',
    'br-serie-c',
  ]),
  entry('serie-d', 'Brasileirão Série D', 'copper', [
    'brasileirao serie d',
    'liga nacional serie d',
    'serie d',
    'serie-d',
    'fic27-comp-04',
    'real-br-serie-d',
    'br-serie-d',
  ]),
  entry('liga-argentina', 'Liga Profesional Argentina', 'gold', [
    'liga profesional argentina',
    'argentina',
    'fic27-comp-05',
    'real-arg-primera',
  ]),
  entry('liga-conmebol', 'Liga Sul-Americana CONMEBOL', 'silver', [
    'liga sul-americana conmebol',
    'liga sul-americana',
    'conmebol',
    'fic27-comp-06',
    'real-conmebol-superliga',
  ]),
  entry('premier-league', 'Premier League', 'gold', [
    'premier league',
    'inglaterra',
    'fic27-comp-07',
    'real-eng-premier',
  ]),
  entry('la-liga', 'La Liga', 'gold', ['la liga', 'espanha', 'fic27-comp-08', 'real-esp-laliga']),
  entry('serie-a-italiana', 'Serie A Italiana', 'gold', [
    'serie a italiana',
    'italia',
    'fic27-comp-09',
    'real-ita-seriea',
  ]),
  entry('bundesliga', 'Bundesliga', 'silver', [
    'bundesliga',
    'alemanha',
    'fic27-comp-10',
    'real-ger-bundesliga',
  ]),
  entry('ligue-1', 'Ligue 1', 'gold', ['ligue 1', 'franca', 'fic27-comp-11', 'real-fra-ligue1']),

  entry('copa-do-brasil', 'Copa do Brasil', 'gold', [
    'copa do brasil',
    'copa nacional',
    'br-copa',
  ]),
  entry('copa-continental', 'Copa Continental', 'silver', [
    'copa continental',
    'sa-continental',
  ]),
  entry('copa-sul-americana', 'Copa Sul-Americana', 'silver', [
    'copa sul-americana',
    'copa sul americana',
    'sa-sul',
  ]),

  entry('paulista', 'Campeonato Paulista', 'gold', ['campeonato paulista', 'paulistao', 'est-sp']),
  entry('carioca', 'Campeonato Carioca', 'gold', ['campeonato carioca', 'carioca', 'est-rj']),
  entry('mineiro', 'Campeonato Mineiro', 'silver', ['campeonato mineiro', 'mineiro', 'est-mg']),
  entry('gaucho', 'Campeonato Gaúcho', 'silver', ['campeonato gaucho', 'gauchao', 'est-rs']),
  entry('paranaense', 'Campeonato Paranaense', 'bronze', [
    'campeonato paranaense',
    'paranaense',
    'est-pr',
  ]),
  entry('baiano', 'Campeonato Baiano', 'gold', ['campeonato baiano', 'baiano', 'est-ba']),
  entry('cearense', 'Campeonato Cearense', 'copper', ['campeonato cearense', 'cearense', 'est-ce']),
  entry('catarinense', 'Campeonato Catarinense', 'silver', [
    'campeonato catarinense',
    'catarinense',
    'est-sc',
  ]),
  entry('goiano', 'Campeonato Goiano', 'bronze', ['campeonato goiano', 'goiano', 'est-go']),
  entry('pernambucano', 'Campeonato Pernambucano', 'gold', [
    'campeonato pernambucano',
    'pernambucano',
    'est-pe',
  ]),

  entry('campeonato-pb', 'Campeonato PB', 'copper', ['campeonato pb', 'est. pb', 'est-pb']),
  entry('campeonato-am', 'Campeonato AM', 'bronze', ['campeonato am', 'est. am', 'est-am']),
  entry('campeonato-df', 'Campeonato DF', 'silver', ['campeonato df', 'est. df', 'est-df']),
  entry('campeonato-pi', 'Campeonato PI', 'copper', ['campeonato pi', 'est. pi', 'est-pi']),
  entry('campeonato-mt', 'Campeonato MT', 'bronze', ['campeonato mt', 'est. mt', 'est-mt']),
  entry('campeonato-pa', 'Campeonato PA', 'gold', ['campeonato pa', 'est. pa', 'est-pa']),
  entry('campeonato-rn', 'Campeonato RN', 'copper', ['campeonato rn', 'est. rn', 'est-rn']),
  entry('campeonato-al', 'Campeonato AL', 'bronze', ['campeonato al', 'est. al', 'est-al']),
  entry('campeonato-se', 'Campeonato SE', 'copper', ['campeonato se', 'est. se', 'est-se']),
  entry('campeonato-ma', 'Campeonato MA', 'bronze', ['campeonato ma', 'est. ma', 'est-ma']),
  entry('campeonato-es', 'Campeonato ES', 'silver', ['campeonato es', 'est. es', 'est-es']),

  entry('copa-nordeste', 'Copa do Nordeste', 'gold', [
    'copa do nordeste',
    'nordestao',
    'est-ne',
  ]),
  entry('copa-sul-brasileira', 'Copa Sul-Brasileira', 'silver', [
    'copa sul-brasileira',
    'copa sul brasileira',
    'est-sul',
  ]),
  entry('copa-norte-centro', 'Copa Norte-Centro', 'bronze', [
    'copa norte-centro',
    'copa norte centro',
    'norte-centro',
    'est-nc',
  ]),
  entry('torneio-regional', 'Torneio Regional', 'copper', [
    'torneio regional',
    'regional',
    'est-reg',
  ]),

  entry('campeonato-ar', 'Campeonato AR', 'gold', ['campeonato ar', 'est. ar', 'est-ar']),
  entry('campeonato-en', 'Campeonato EN', 'silver', ['campeonato en', 'est. en', 'est-en']),
  entry('campeonato-it', 'Campeonato IT', 'gold', ['campeonato it', 'est. it', 'est-it']),
  entry('campeonato-fr', 'Campeonato FR', 'silver', ['campeonato fr', 'est. fr', 'est-fr']),
  entry('campeonato-de', 'Campeonato DE', 'silver', ['campeonato de', 'est. de', 'est-de']),

  entry('copa-do-mundo', 'Copa do Mundo', 'gold', ['copa do mundo']),
  entry('copa-america', 'Copa América', 'gold', ['copa america']),
  entry('eurocopa', 'Eurocopa', 'silver', ['eurocopa']),
  entry('torneio-intercontinental', 'Torneio Intercontinental FIFA', 'gold', [
    'torneio intercontinental fifa',
    'torneio intercontinental',
  ]),

  entry('generico-liga', 'Liga', 'gold', []),
  entry('generico-copa', 'Copa', 'gold', []),
  entry('generico-estadual', 'Estadual', 'bronze', []),
  entry('generico-continental', 'Continental', 'silver', []),
];

const CATALOG_BY_ID = new Map(TROPHY_CATALOG.map((item) => [item.id, item]));

export const PLAYABLE_TROPHY_IDS: readonly string[] = TROPHY_CATALOG.filter(
  (item) => !item.id.startsWith('generico-'),
).map((item) => item.id);

export function normalizeTrophyHaystack(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function haystackOf(input: TrophyResolveInput): string {
  return normalizeTrophyHaystack(
    [input.competition, input.title, input.shortName, input.competitionId].filter(Boolean).join(' '),
  );
}

function aliasScore(haystack: string, alias: string): number {
  const needle = normalizeTrophyHaystack(alias);
  if (!needle) return 0;
  if (haystack === needle) return 1000 + needle.length;
  if (haystack.includes(needle)) return needle.length;
  return 0;
}

export function resolveTrophyCatalogEntry(input: TrophyResolveInput): TrophyCatalogEntry {
  const haystack = haystackOf(input);
  let best: TrophyCatalogEntry | null = null;
  let bestScore = 0;

  for (const item of TROPHY_CATALOG) {
    if (item.id.startsWith('generico-')) continue;
    for (const alias of item.aliases) {
      const score = aliasScore(haystack, alias);
      if (score > bestScore) {
        best = item;
        bestScore = score;
      }
    }
  }

  if (best) return best;

  if (haystack.includes('copa sul')) {
    if (input.type === 'state' || haystack.includes('brasileira')) {
      return CATALOG_BY_ID.get('copa-sul-brasileira')!;
    }
    return CATALOG_BY_ID.get('copa-sul-americana')!;
  }

  if (input.type === 'continental') return CATALOG_BY_ID.get('generico-continental')!;
  if (input.type === 'cup') return CATALOG_BY_ID.get('generico-copa')!;
  if (input.type === 'state') return CATALOG_BY_ID.get('generico-estadual')!;
  if (input.type === 'league') return CATALOG_BY_ID.get('generico-liga')!;

  if (haystack.includes('copa') || haystack.includes('taca')) {
    return CATALOG_BY_ID.get('generico-copa')!;
  }
  if (
    haystack.includes('estadual') ||
    haystack.includes('campeonato') ||
    haystack.includes('regional')
  ) {
    return CATALOG_BY_ID.get('generico-estadual')!;
  }
  if (haystack.includes('continental') || haystack.includes('mundial')) {
    return CATALOG_BY_ID.get('generico-continental')!;
  }

  return CATALOG_BY_ID.get('generico-liga')!;
}

export function resolveTrophyModelUrl(input: TrophyResolveInput): string {
  return resolveTrophyCatalogEntry(input).modelUrl;
}
