import { evaluateCareerClubFinances } from './clubFinanceCycle';
import { evaluatePostMatchClimate, type PostMatchClimate } from './fanAndBoardCausality';
import { fnv1a32 } from './saveMetadata';
import type { Club, ClubExtended, FormResult, GameState, MatchFixture, NewsItem, Player } from './types';

export type CareerClub = Club & ClubExtended;

export const NEWS_CAP = 40;

function sanitizeNewsText(text: string): string {
  return text.replace(/\s*&\s*/g, ' e ').replace(/\s{2,}/g, ' ').trim();
}

function pickNewsVariant(seedKey: string, variants: readonly string[]): string {
  if (variants.length === 0) return '';
  return variants[fnv1a32(seedKey) % variants.length];
}

const PLACEHOLDER_HEADLINES = [
  'evolução nos treinos',
  'relatório inicial das categorias de base disponível',
  'cinco jovens promessas',
  'placeholder',
  'lorem ipsum',
  'manchete de estoque',
];

export function formatNewsBRL(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}R$ ${Math.abs(rounded).toLocaleString('pt-BR')}`;
}

export function prependCareerNews(existing: NewsItem[], items: NewsItem[], cap = NEWS_CAP): NewsItem[] {
  const seen = new Set(existing.map((item) => item.id));
  const fresh = items.filter((item) => item.id && !seen.has(item.id));
  return [...fresh, ...existing].slice(0, cap);
}

export function isPlaceholderNewsHeadline(title: string, body = ''): boolean {
  const haystack = `${title} ${body}`.toLowerCase();
  return PLACEHOLDER_HEADLINES.some((token) => haystack.includes(token));
}

function newsItem(
  id: string,
  day: number,
  category: NewsItem['category'],
  title: string,
  body: string,
): NewsItem {
  return {
    id,
    day,
    category,
    title: sanitizeNewsText(title),
    body: sanitizeNewsText(body),
    read: false,
  };
}

function countByName(names: string[]): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts.entries()].map(([name, count]) => ({ name, count }));
}

function formatScorerPhrase(names: string[]): string {
  const grouped = countByName(names);
  if (grouped.length === 0) return '';
  return grouped
    .map((item) => (item.count > 1 ? `${item.name} (${item.count})` : item.name))
    .join(', ');
}

function nextUserFixture(
  fixtures: MatchFixture[],
  userClubId: string,
): MatchFixture | undefined {
  return [...fixtures]
    .filter((fixture) => !fixture.played && (fixture.homeClubId === userClubId || fixture.awayClubId === userClubId))
    .sort((a, b) => a.day - b.day || a.round - b.round)[0];
}

export function collectUserMatchInjuries(params: {
  fixture: MatchFixture;
  userClub: CareerClub;
  injuredDetails?: Array<{ playerId: string; label: string; days: number }>;
}): Array<{ playerName: string; label: string; days: number }> {
  const byName = new Map<string, { playerName: string; label: string; days: number }>();
  const playerById = new Map(params.userClub.players.map((player) => [player.id, player]));
  const playerByName = new Map<string, Player>();
  for (const player of params.userClub.players) {
    playerByName.set(player.name, player);
    playerByName.set(player.shortName, player);
  }

  for (const detail of params.injuredDetails ?? []) {
    const player = playerById.get(detail.playerId);
    if (!player) continue;
    byName.set(player.name, {
      playerName: player.name,
      label: detail.label,
      days: detail.days,
    });
  }

  for (const event of params.fixture.events ?? []) {
    if (event.type !== 'injury' || event.clubId !== params.userClub.id) continue;
    const player = playerByName.get(event.playerName);
    const existing = player ? byName.get(player.name) : byName.get(event.playerName);
    if (existing) continue;
    byName.set(player?.name ?? event.playerName, {
      playerName: player?.name ?? event.playerName,
      label: player?.injuryType ?? 'lesão em campo',
      days: player?.injuredDays ?? 0,
    });
  }

  return [...byName.values()];
}

export function buildOpeningCareerNews(params: {
  day: number;
  coachName: string;
  club: CareerClub;
  leagueName: string;
  targetRank: number;
  fixtures: MatchFixture[];
  clubs: Array<CareerClub>;
  seasonYear: number;
  packLabel?: string;
}): NewsItem[] {
  const books = evaluateCareerClubFinances(params.club);
  const youth = params.club.youthAcademy ?? [];
  const youthNames = youth.map((player) => player.name);
  const nextFix = nextUserFixture(params.fixtures, params.club.id);
  const opponentId = nextFix
    ? nextFix.homeClubId === params.club.id
      ? nextFix.awayClubId
      : nextFix.homeClubId
    : undefined;
  const opponent = opponentId ? params.clubs.find((club) => club.id === opponentId) : undefined;
  const venue = nextFix
    ? nextFix.homeClubId === params.club.id
      ? params.club.stadium
      : opponent?.stadium ?? params.club.stadium
    : params.club.stadium;

  const items: NewsItem[] = [
    newsItem(
      'news-welcome',
      params.day,
      'clube',
      `${params.coachName} assume o comando do ${params.club.name}`,
      params.packLabel
        ? `A diretoria apresentou ${params.coachName} para a temporada ${params.seasonYear} da ${params.leagueName} (${params.packLabel}). A meta é terminar entre os ${params.targetRank} primeiros.`
        : `A diretoria apresentou oficialmente o técnico ${params.coachName} para a temporada ${params.seasonYear} da ${params.leagueName}. A expectativa principal é terminar entre os ${params.targetRank} primeiros.`,
    ),
    newsItem(
      'news-open-finance',
      params.day,
      'diretoria',
      `${params.club.shortName} abre a temporada com caixa de ${formatNewsBRL(books.cash)} e situação ${books.situationLabel}`,
      `Livro do ${params.club.name}: caixa ${formatNewsBRL(books.cash)}, dívida ${formatNewsBRL(books.debt)}, receita mensal ${formatNewsBRL(books.monthlyRevenue)} e folha semanal ${formatNewsBRL(books.weeklyWageBill)} de ${params.club.players.length} atletas. O ${params.club.stadium} tem ${params.club.stadiumCapacity.toLocaleString('pt-BR')} lugares e ingresso a ${formatNewsBRL(books.ticketPrice)}.`,
    ),
  ];

  if (youth.length > 0) {
    items.push(
      newsItem(
        'news-academy',
        params.day,
        'diretoria',
        `${youth.length} ${youth.length === 1 ? 'jovem da base está' : 'jovens da base estão'} no ${params.club.shortName} para avaliação`,
        `Elenco Sub-20 disponível: ${youthNames.join(', ')}. Promoção ao profissional altera o elenco e a folha do clube.`,
      ),
    );
  }

  if (nextFix && opponent) {
    items.push(
      newsItem(
        'news-open-fixture',
        params.day,
        'competicoes',
        `Estreia marcada: ${params.club.shortName} x ${opponent.shortName} no dia ${nextFix.day}`,
        `${nextFix.stageLabel ?? `Rodada ${nextFix.round}`} em ${venue}. ${params.club.name} enfrenta o ${opponent.name} (${opponent.city}).`,
      ),
    );
  }

  return items;
}

function buildMatchEditorialLead(params: {
  climate: PostMatchClimate;
  seedKey: string;
  competitionLabel: string;
  stageLabel: string;
  userClub: CareerClub;
  opponent: CareerClub;
  isUserHome: boolean;
}): string {
  const { climate, seedKey, competitionLabel, stageLabel, userClub, opponent, isUserHome } = params;
  const hero = climate.heroName;

  if (climate.decidedByPenalties) {
    return climate.outcome === 'win'
      ? pickNewsVariant(`${seedKey}|pen-win`, [
          `Haja coração nos pênaltis (${competitionLabel})`,
          `Classificação dramática nos pênaltis (${competitionLabel})`,
          `Nos pênaltis, ${userClub.shortName} avança (${competitionLabel})`,
        ])
      : pickNewsVariant(`${seedKey}|pen-loss`, [
          `Drama nos pênaltis (${competitionLabel})`,
          `Queda dolorida nos pênaltis (${competitionLabel})`,
          `Fim de linha nos pênaltis (${competitionLabel})`,
        ]);
  }

  if (climate.outcome === 'win') {
    if (climate.isGoleada) {
      if (hero && climate.heroGoals >= 3) {
        return pickNewsVariant(`${seedKey}|gol-hat`, [
          `Noite histórica de ${hero} em goleada`,
          `Show de ${hero} comanda goleada`,
          `${hero} brilha com três gols em atropelo`,
        ]);
      }
      return pickNewsVariant(`${seedKey}|gol-win`, [
        `Goleada de autoridade na ${competitionLabel}`,
        `Atropelo do ${userClub.shortName} na ${competitionLabel}`,
        `Show em campo na ${competitionLabel}`,
      ]);
    }
    if (climate.isDerby) {
      return pickNewsVariant(`${seedKey}|derby-win`, [
        `Clássico pintado de vitória`,
        `Triunfo gigante no clássico`,
        `${userClub.shortName} vence o clássico`,
      ]);
    }
    if (climate.upsetKind === 'zebra_positiva') {
      return pickNewsVariant(`${seedKey}|upset-win`, [
        isUserHome ? `Zebra em casa na ${competitionLabel}` : `Zebra fora de casa na ${competitionLabel}`,
        `Vitória gigante sobre favorito`,
        `Surpresa de peso na ${competitionLabel}`,
      ]);
    }
    if (climate.winStreak >= 3) {
      return pickNewsVariant(`${seedKey}|streak-win`, [
        `Embalado (${climate.winStreak}ª vitória seguida)`,
        `Sequência quente do ${userClub.shortName}`,
        `${userClub.shortName} embala na ${competitionLabel}`,
      ]);
    }
    if (hero && climate.heroGoals >= 2) {
      return pickNewsVariant(`${seedKey}|hero-win`, [
        `Noite de ${hero} na ${competitionLabel}`,
        `Brilho de ${hero} decide`,
        `${hero} comanda vitória na ${competitionLabel}`,
      ]);
    }
    if (climate.isUnderPressure) {
      return pickNewsVariant(`${seedKey}|relief-win`, [
        `Vitória de alívio sob pressão`,
        `Respiro importante na ${competitionLabel}`,
        `${userClub.shortName} responde em campo`,
      ]);
    }
  } else if (climate.outcome === 'loss') {
    if (climate.isGoleada) {
      return pickNewsVariant(`${seedKey}|gol-loss`, [
        `Goleada dura e pressão no ${userClub.shortName}`,
        `Noite para esquecer na ${competitionLabel}`,
        `Revés pesado acende alerta`,
      ]);
    }
    if (climate.isDerby) {
      return pickNewsVariant(`${seedKey}|derby-loss`, [
        `Derrota amarga no clássico`,
        `Revés dolorido no clássico`,
        `Clássico cobra preço caro`,
      ]);
    }
    if (climate.upsetKind === 'tropeco_favorito') {
      return pickNewsVariant(`${seedKey}|upset-loss`, [
        `Tropeço inesperado em casa`,
        `Surpresa amarga diante do ${opponent.shortName}`,
        `Alerta ligado após tropeço em casa`,
      ]);
    }
    if (climate.lossStreak >= 3) {
      return pickNewsVariant(`${seedKey}|streak-loss`, [
        `Crise aumenta (${climate.lossStreak}ª derrota seguida)`,
        `Sinal vermelho no ${userClub.shortName}`,
        `Sequência negativa derruba o clima`,
      ]);
    }
  } else {
    if (climate.isDerby) {
      return pickNewsVariant(`${seedKey}|derby-draw`, [
        `Clássico pegado termina igual`,
        `Tudo igual no clássico`,
        `Empate quente no clássico`,
      ]);
    }
    if (climate.upsetKind === 'zebra_positiva') {
      return pickNewsVariant(`${seedKey}|upset-draw`, [
        `Ponto gigante fora de casa`,
        `Empate de peso diante do favorito`,
      ]);
    }
    if (climate.upsetKind === 'tropeco_favorito') {
      return pickNewsVariant(`${seedKey}|slip-draw`, [
        `Tropeço em casa freia o ${userClub.shortName}`,
        `Empate com gosto de derrota em casa`,
      ]);
    }
    if (climate.winlessStreak >= 3) {
      return pickNewsVariant(`${seedKey}|drought-draw`, [
        `Jejum chega a ${climate.winlessStreak} jogos`,
        `${userClub.shortName} segue sem vencer`,
      ]);
    }
  }

  return `${competitionLabel} · ${stageLabel}`;
}

function buildMatchClimateNote(params: {
  climate: PostMatchClimate;
  seedKey: string;
  userClub: CareerClub;
  opponent: CareerClub;
  isUserHome: boolean;
  ultimatumRemaining?: number | null;
}): string {
  const { climate, seedKey, userClub, opponent, isUserHome, ultimatumRemaining } = params;
  const parts: string[] = [];

  if (climate.outcome === 'win') {
    if (climate.isGoleada) {
      parts.push(
        pickNewsVariant(`${seedKey}|note-gol-win`, [
          `Goleada com autoridade sobre o ${opponent.shortName} que empolga as arquibancadas.`,
          `Domínio amplo de ponta a ponta e saldo expressivo para dar confiança ao elenco.`,
          `Atuação contundente do ${userClub.shortName}, sem dar chances de reação ao ${opponent.shortName}.`,
        ]),
      );
    } else if (climate.isDerby) {
      parts.push(
        pickNewsVariant(`${seedKey}|note-derby-win`, [
          `Triunfo no clássico sobre o rival ${opponent.shortName} inflama a torcida e dá moral extra ao comando.`,
          `Vitória em clássico vale mais do que os pontos e fortalece o ambiente no vestiário.`,
          `A arquibancada celebra o domínio no clássico diante do ${opponent.shortName}.`,
        ]),
      );
    } else if (climate.upsetKind === 'zebra_positiva') {
      parts.push(
        pickNewsVariant(`${seedKey}|note-upset-win`, [
          `Resultado surpreendente diante de um adversário mais cotado, mostrando força competitiva ${isUserHome ? 'em casa' : 'longe de seus domínios'}.`,
          `O ${userClub.shortName} contrariou o favoritismo do ${opponent.shortName} e sai fortalecido da rodada.`,
        ]),
      );
    }

    if (climate.winStreak >= 3) {
      parts.push(
        pickNewsVariant(`${seedKey}|note-wstreak`, [
          `A equipe embala ${climate.winStreak} vitórias seguidas e ganha tração na temporada.`,
          `Já são ${climate.winStreak} triunfos consecutivos de um grupo cada vez mais confiante.`,
        ]),
      );
    } else if (climate.unbeatenStreak >= 4) {
      parts.push(
        `A invencibilidade chega a ${climate.unbeatenStreak} jogos e consolida a regularidade do time.`,
      );
    }

    if (ultimatumRemaining !== null && ultimatumRemaining !== undefined) {
      parts.push('O resultado dá fôlego decisivo dentro do ultimato imposto pela diretoria.');
    } else if (climate.isUnderPressure) {
      parts.push('A vitória alivia a pressão da diretoria e devolve tranquilidade para a semana de trabalho.');
    }
  } else if (climate.outcome === 'loss') {
    if (climate.isGoleada) {
      parts.push(
        pickNewsVariant(`${seedKey}|note-gol-loss`, [
          `A goleada sofrida expôs falhas coletivas e aumentou imediatamente a cobrança nas arquibancadas.`,
          `Derrota elástica que liga o sinal de alerta no vestiário e na diretoria.`,
          `Placar duro diante do ${opponent.shortName} gera repercussão pesada na imprensa esportiva.`,
        ]),
      );
    } else if (climate.isDerby) {
      parts.push(
        pickNewsVariant(`${seedKey}|note-derby-loss`, [
          `Cair no clássico para o ${opponent.shortName} pesa no ambiente e eleva o tom da torcida.`,
          `O revés diante do rival aumenta a pressão por uma resposta já na próxima rodada.`,
        ]),
      );
    } else if (climate.upsetKind === 'tropeco_favorito') {
      parts.push(
        pickNewsVariant(`${seedKey}|note-upset-loss`, [
          `Tropeço inesperado diante de um rival abaixo nas previsões frustra a torcida ${isUserHome ? 'em casa' : ''}.`,
          `Derrota fora da curva contra o ${opponent.shortName} cobra ajustes imediatos da comissão técnica.`,
        ]),
      );
    }

    if (climate.lossStreak >= 3) {
      parts.push(
        pickNewsVariant(`${seedKey}|note-lstreak`, [
          `A ${climate.lossStreak}ª derrota seguida aprofunda a crise e pressiona o comando técnico.`,
          `Com ${climate.lossStreak} reveses consecutivos, diretoria e arquibancada exigem virada urgente.`,
        ]),
      );
    } else if (climate.winlessStreak >= 3) {
      parts.push(`O jejum chega a ${climate.winlessStreak} partidas sem vitória e aumenta o desgaste interno.`);
    }

    if (ultimatumRemaining !== null && ultimatumRemaining !== undefined) {
      parts.push('O tropeço reduz ainda mais a margem de erro sob o ultimato da diretoria.');
    } else if (climate.isUnderPressure) {
      parts.push('A pressão nos bastidores sobe de tom e o cargo passa a ser debatido na imprensa.');
    }
  } else {
    if (climate.isDerby) {
      parts.push(
        pickNewsVariant(`${seedKey}|note-derby-draw`, [
          `Clássico intenso e equilibrado do início ao fim, com disputa acirrada em cada setor.`,
          `Empate quente no clássico mantém a rivalidade acesa para o próximo encontro.`,
        ]),
      );
    } else if (climate.upsetKind === 'zebra_positiva') {
      parts.push(
        `Ponto valorizado fora de casa contra um adversário mais forte na briga pela parte de cima.`,
      );
    } else if (climate.upsetKind === 'tropeco_favorito') {
      parts.push(
        `Empate com sabor amargo em casa diante de um adversário inferior deixa pontos valiosos pelo caminho.`,
      );
    }

    if (climate.winlessStreak >= 3) {
      parts.push(
        `A sequência sem vencer chega a ${climate.winlessStreak} jogos e cobra pontaria na próxima rodada.`,
      );
    } else if (climate.unbeatenStreak >= 4) {
      parts.push(`Mesmo sem vencer, o ${userClub.shortName} sustenta ${climate.unbeatenStreak} jogos de invencibilidade.`);
    }
  }

  if (climate.heroName && climate.heroGoals >= 3) {
    parts.push(`${climate.heroName} viveu atuação inesquecível ao marcar ${climate.heroGoals} gols.`);
  } else if (climate.heroName && climate.heroGoals === 2) {
    parts.push(`${climate.heroName} foi decisivo com dois gols na partida.`);
  }

  return parts.join(' ').trim();
}

function buildMarqueePressPulseNews(params: {
  fixture: MatchFixture;
  climate: PostMatchClimate;
  seedKey: string;
  day: number;
  userClub: CareerClub;
  opponent: CareerClub;
  isUserHome: boolean;
  competitionLabel: string;
  rank: number;
  isLeague: boolean;
}): NewsItem | null {
  const { climate, seedKey, day, userClub, opponent, isUserHome, competitionLabel, rank, isLeague } = params;
  const score = `${climate.userGoals} a ${climate.oppGoals}`;
  const venueWord = isUserHome ? 'em casa' : 'fora de casa';
  const rankNote = isLeague ? ` O time agora aparece em ${rank}º na ${competitionLabel}.` : '';

  if (climate.climateTag === 'goleada_favor') {
    const title = pickNewsVariant(`${seedKey}|pulse-gw-t`, [
      `Imprensa exalta goleada do ${userClub.shortName} por ${score} sobre o ${opponent.shortName}`,
      `Arquibancada em festa após atropelo do ${userClub.shortName} (${score})`,
    ]);
    const body = pickNewsVariant(`${seedKey}|pulse-gw-b`, [
      `Os analistas destacaram o volume ofensivo do ${userClub.shortName} ${venueWord}.${climate.heroName ? ` ${climate.heroName} concentrou os elogios após o apito final.` : ''}${rankNote}`,
      `A torcida saiu empolgada com a contundência do ${score} diante do ${opponent.shortName}.${climate.winStreak >= 3 ? ` O clube já soma ${climate.winStreak} vitórias seguidas.` : ''}${rankNote}`,
    ]);
    return newsItem(`news-press-pulse-${params.fixture.id}`, day, 'imprensa', title, body);
  }

  if (climate.climateTag === 'goleada_contra') {
    const title = pickNewsVariant(`${seedKey}|pulse-gl-t`, [
      `Repercussão pesada: goleada de ${score} abre crise no ${userClub.shortName}`,
      `Torcida cobra explicações após revés elástico diante do ${opponent.shortName}`,
    ]);
    const body = pickNewsVariant(`${seedKey}|pulse-gl-b`, [
      `A imprensa local apontou fragilidade defensiva na derrota por ${score} ${venueWord}. A pressão sobre o vestiário e o comando cresce para a próxima rodada.${rankNote}`,
      `O placar elástico irritou a arquibancada do ${userClub.shortName}, que exige reação imediata depois da atuação abaixo contra o ${opponent.shortName}.${rankNote}`,
    ]);
    return newsItem(`news-press-pulse-${params.fixture.id}`, day, 'torcida', title, body);
  }

  if (climate.climateTag === 'classico_vitoria') {
    const title = pickNewsVariant(`${seedKey}|pulse-dw-t`, [
      `Festa na cidade: torcida do ${userClub.shortName} repercute triunfo no clássico`,
      `Vitória no clássico sobre o ${opponent.shortName} muda o patamar do ${userClub.shortName}`,
    ]);
    const body = `Vencer o rival ${opponent.shortName} por ${score} ${venueWord} deu crédito imediato à comissão técnica e aqueceu a procura por ingressos no ${userClub.stadium}.${climate.heroName ? ` ${climate.heroName} saiu ovacionado.` : ''}${rankNote}`;
    return newsItem(`news-press-pulse-${params.fixture.id}`, day, 'torcida', title, body);
  }

  if (climate.climateTag === 'classico_derrota') {
    const title = pickNewsVariant(`${seedKey}|pulse-dl-t`, [
      `Clássico deixa marcas: cobrança dispara no ${userClub.shortName}`,
      `Derrota para o rival ${opponent.shortName} aumenta a pressão nas arquibancadas`,
    ]);
    const body = `O revés por ${score} no clássico repercutiu fortemente entre torcedores e cronistas de ${userClub.city}. Diretoria observa de perto a resposta do elenco na sequência.${rankNote}`;
    return newsItem(`news-press-pulse-${params.fixture.id}`, day, 'torcida', title, body);
  }

  if (climate.climateTag === 'zebra_positiva' && climate.outcome === 'win') {
    const title = pickNewsVariant(`${seedKey}|pulse-zw-t`, [
      `Zebra da rodada: ${userClub.shortName} surpreende o favorito ${opponent.shortName}`,
      `Imprensa destaca façanha do ${userClub.shortName} diante do ${opponent.shortName}`,
    ]);
    const body = `Poucos esperavam o triunfo por ${score} ${venueWord} frente a um elenco mais cotado. A atuação disciplinada colocou o ${userClub.shortName} no centro do noticiário esportivo.${rankNote}`;
    return newsItem(`news-press-pulse-${params.fixture.id}`, day, 'imprensa', title, body);
  }

  if (climate.climateTag === 'tropeco_favorito' && climate.outcome === 'loss') {
    const title = pickNewsVariant(`${seedKey}|pulse-zl-t`, [
      `Surpresa amarga: tropeço contra o ${opponent.shortName} gera vaias no ${userClub.shortName}`,
      `Imprensa questiona postura do ${userClub.shortName} após derrota inesperada`,
    ]);
    const body = `Como favorito ${venueWord}, o ${userClub.shortName} deixou a desejar no ${score} frente ao ${opponent.shortName}. Torcedores cobraram intensidade na saída do estádio.${rankNote}`;
    return newsItem(`news-press-pulse-${params.fixture.id}`, day, 'torcida', title, body);
  }

  if (climate.climateTag === 'embalo' && climate.winStreak >= 3) {
    const title = `${userClub.shortName} chega a ${climate.winStreak} vitórias seguidas e empolga na ${competitionLabel}`;
    const body = `A consistência recente transformou o clima em ${userClub.city}. Com ${climate.winStreak} triunfos em série, o grupo ganha respaldo da torcida e da diretoria.${rankNote}`;
    return newsItem(`news-press-pulse-${params.fixture.id}`, day, 'imprensa', title, body);
  }

  if (climate.climateTag === 'crise' && climate.lossStreak >= 3) {
    const title = `Sequência de ${climate.lossStreak} derrotas acende sinal vermelho no ${userClub.shortName}`;
    const body = `O jejum de resultados abalou a paciência nas arquibancadas e elevou a cobrança nos bastidores do ${userClub.name}. A próxima rodada ganha peso de decisão.${rankNote}`;
    return newsItem(`news-press-pulse-${params.fixture.id}`, day, 'imprensa', title, body);
  }

  return null;
}

export function buildUserMatchNews(params: {
  fixture: MatchFixture;
  home: CareerClub;
  away: CareerClub;
  userClub: CareerClub;
  opponent: CareerClub;
  isUserHome: boolean;
  rank: number;
  competitionLabel: string;
  stageLabel: string;
  day: number;
  isLeague: boolean;
  injuries: Array<{ playerName: string; label: string; days: number }>;
  gateLabel?: string;
  gateAmount?: number;
  isDerby?: boolean;
  recentForm?: readonly FormResult[];
  boardConfidence?: number;
  supporterConfidence?: number;
  ultimatumRemaining?: number | null;
}): NewsItem[] {
  const homeGoals = params.fixture.homeGoals ?? 0;
  const awayGoals = params.fixture.awayGoals ?? 0;
  const userGoals = params.isUserHome ? homeGoals : awayGoals;
  const oppGoals = params.isUserHome ? awayGoals : homeGoals;
  const penaltyTag =
    params.fixture.decidedByPenalties &&
    params.fixture.penaltyHome != null &&
    params.fixture.penaltyAway != null
      ? ` (${params.fixture.penaltyHome}x${params.fixture.penaltyAway} pên.)`
      : '';
  const userPens = params.isUserHome ? params.fixture.penaltyHome : params.fixture.penaltyAway;
  const oppPens = params.isUserHome ? params.fixture.penaltyAway : params.fixture.penaltyHome;
  const decidedOnPenalties =
    Boolean(params.fixture.decidedByPenalties) && userPens != null && oppPens != null;
  const resultWord =
    userGoals > oppGoals || Boolean(decidedOnPenalties && (userPens ?? 0) > (oppPens ?? 0))
      ? 'vence'
      : userGoals < oppGoals || Boolean(decidedOnPenalties && (userPens ?? 0) < (oppPens ?? 0))
        ? 'perde'
        : 'empata';
  const venueWord = params.isUserHome ? 'em casa' : 'fora';
  const periodLabel = params.fixture.extraTime ? 'na prorrogação' : 'no tempo regulamentar';
  const outcomeSentence = decidedOnPenalties
    ? `O ${params.userClub.shortName} ${resultWord} ${venueWord} para o ${params.opponent.shortName} nos pênaltis por ${userPens} a ${oppPens}, após ${userGoals} a ${oppGoals} ${periodLabel}.`
    : `O ${params.userClub.shortName} ${resultWord} ${venueWord} para o ${params.opponent.shortName} por ${userGoals} a ${oppGoals}.`;

  const climate = evaluatePostMatchClimate({
    fixture: params.fixture,
    userClub: params.userClub,
    opponent: params.opponent,
    isUserHome: params.isUserHome,
    isDerby: params.isDerby,
    recentForm: params.recentForm,
    boardConfidence: params.boardConfidence,
    supporterConfidence: params.supporterConfidence,
    ultimatumRemaining: params.ultimatumRemaining,
  });
  const seedKey = `${params.fixture.id}|${params.day}|${params.fixture.round}|${params.userClub.id}`;
  const editorialLead = buildMatchEditorialLead({
    climate,
    seedKey,
    competitionLabel: params.competitionLabel,
    stageLabel: params.stageLabel,
    userClub: params.userClub,
    opponent: params.opponent,
    isUserHome: params.isUserHome,
  });
  const climateNote = buildMatchClimateNote({
    climate,
    seedKey,
    userClub: params.userClub,
    opponent: params.opponent,
    isUserHome: params.isUserHome,
    ultimatumRemaining: params.ultimatumRemaining,
  });

  const homeScorers = (params.fixture.events ?? [])
    .filter((event) => event.type === 'goal' && event.clubId === params.home.id)
    .map((event) => event.playerName);
  const awayScorers = (params.fixture.events ?? [])
    .filter((event) => event.type === 'goal' && event.clubId === params.away.id)
    .map((event) => event.playerName);

  const scorerLines: string[] = [];
  if (homeScorers.length > 0) {
    scorerLines.push(`Gols do ${params.home.shortName}: ${formatScorerPhrase(homeScorers)}.`);
  }
  if (awayScorers.length > 0) {
    scorerLines.push(`Gols do ${params.away.shortName}: ${formatScorerPhrase(awayScorers)}.`);
  }
  if (homeScorers.length === 0 && awayScorers.length === 0) {
    scorerLines.push(homeGoals + awayGoals === 0 ? 'Ninguém balançou as redes.' : 'O placar foi registrado sem lista de artilheiros.');
  }

  const motm = params.fixture.stats?.manOfTheMatch;
  const tableLine = params.isLeague
    ? `O ${params.userClub.shortName} ocupa a ${params.rank}ª posição na ${params.competitionLabel}.`
    : `${params.competitionLabel} · ${params.stageLabel}.`;
  const venue = params.home.stadium;
  const gateLine =
    params.gateAmount != null
      ? params.gateLabel
        ? ` ${params.gateLabel}.`
        : ` Bilheteria em casa no ${params.home.stadium}: ${formatNewsBRL(params.gateAmount)}.`
      : '';

  const items: NewsItem[] = [
    newsItem(
      `news-${params.fixture.id}`,
      params.day,
      'competicoes',
      `${editorialLead}: ${params.home.shortName} ${homeGoals} x ${awayGoals} ${params.away.shortName}${penaltyTag}`,
      `${outcomeSentence} ${climateNote ? `${climateNote} ` : ''}${scorerLines.join(' ')} ${tableLine} Estádio: ${venue}.${motm ? ` Destaque: ${motm}.` : ''}${gateLine}`.replace(/\s+/g, ' ').trim(),
    ),
  ];

  const marqueePulse = buildMarqueePressPulseNews({
    fixture: params.fixture,
    climate,
    seedKey,
    day: params.day,
    userClub: params.userClub,
    opponent: params.opponent,
    isUserHome: params.isUserHome,
    competitionLabel: params.competitionLabel,
    rank: params.rank,
    isLeague: params.isLeague,
  });
  if (marqueePulse) {
    items.push(marqueePulse);
  }

  for (const injury of params.injuries) {
    const daysLabel =
      injury.days === 1 ? '1 dia' : injury.days > 0 ? `${injury.days} dias` : 'prazo a confirmar pelo DM';
    items.unshift(
      newsItem(
        `news-match-inj-${params.fixture.id}-${injury.playerName}`,
        params.day,
        'lesoes',
        `${injury.playerName} deixa o jogo do ${params.userClub.shortName} com ${injury.label}`,
        `Lesão em ${venue} contra o ${params.opponent.shortName}. Departamento médico estima ${daysLabel} de recuperação.`,
      ),
    );
  }

  return items;
}

export function buildTicketPriceNews(params: {
  day: number;
  club: CareerClub;
  previousPrice: number;
  nextPrice: number;
  previousAttendance: number;
  nextAttendance: number;
  previousGate: number;
  nextGate: number;
}): NewsItem {
  const direction = params.nextPrice > params.previousPrice ? 'sobe' : 'cai';
  return newsItem(
    `news-ticket-d${params.day}-${params.nextPrice}`,
    params.day,
    'torcida',
    `Ingresso do ${params.club.shortName} ${direction} de ${formatNewsBRL(params.previousPrice)} para ${formatNewsBRL(params.nextPrice)}`,
    `No ${params.club.stadium} (${params.club.stadiumCapacity.toLocaleString('pt-BR')} lugares), o público esperado em casa passa de ${params.previousAttendance.toLocaleString('pt-BR')} para ${params.nextAttendance.toLocaleString('pt-BR')}. A bilheteria esperada muda de ${formatNewsBRL(params.previousGate)} para ${formatNewsBRL(params.nextGate)}.`,
  );
}

export function buildCreditNews(params: {
  day: number;
  club: CareerClub;
  amount: number;
}): NewsItem {
  const books = evaluateCareerClubFinances(params.club);
  return newsItem(
    `news-credit-d${params.day}-${params.amount}-${books.debt}`,
    params.day,
    'diretoria',
    `${params.club.shortName} contrata crédito de ${formatNewsBRL(params.amount)}`,
    `O caixa sobe para ${formatNewsBRL(books.cash)} e a dívida vai a ${formatNewsBRL(books.debt)}. Situação atual: ${books.situationLabel}. Serviço mensal da dívida: ${formatNewsBRL(books.debtServiceMonthly)}.`,
  );
}

export function buildDebtRepayNews(params: {
  day: number;
  club: CareerClub;
  payment: number;
}): NewsItem {
  const books = evaluateCareerClubFinances(params.club);
  return newsItem(
    `news-debt-pay-d${params.day}-${params.payment}-${books.debt}`,
    params.day,
    'diretoria',
    `${params.club.shortName} amortiza ${formatNewsBRL(params.payment)} da dívida`,
    `Depois do pagamento, a dívida fica em ${formatNewsBRL(books.debt)} e o caixa em ${formatNewsBRL(books.cash)}. Situação: ${books.situationLabel}.`,
  );
}

export function buildMonthlyFinanceNews(params: {
  day: number;
  club: CareerClub;
  previousCash: number;
  previousDebt: number;
}): NewsItem | null {
  const books = evaluateCareerClubFinances(params.club);
  const cashCrisis = books.cash < 0 || books.situation === 'crise';
  const debtPressure = books.debt > 0 && (books.situation === 'endividado' || books.debt > params.previousDebt);
  if (!cashCrisis && !debtPressure && books.situation !== 'apertado') {
    return null;
  }

  const title =
    books.cash < 0
      ? `Crise de caixa no ${params.club.shortName}: ${formatNewsBRL(books.cash)}`
      : books.situation === 'crise'
        ? `Situação de crise no ${params.club.shortName}: caixa ${formatNewsBRL(books.cash)} e dívida ${formatNewsBRL(books.debt)}`
        : debtPressure
          ? `Dívida do ${params.club.shortName} chega a ${formatNewsBRL(books.debt)}`
          : `Contas apertadas no ${params.club.shortName} após o fechamento mensal`;

  return newsItem(
    `news-month-fin-${params.day}-${books.situation}-${books.cash}-${books.debt}`,
    params.day,
    'diretoria',
    title,
    `Fechamento do dia ${params.day}: caixa ${formatNewsBRL(params.previousCash)} → ${formatNewsBRL(books.cash)}, dívida ${formatNewsBRL(params.previousDebt)} → ${formatNewsBRL(books.debt)}. Situação ${books.situationLabel}. Resultado operacional mensal ${formatNewsBRL(books.operatingResult)}.`,
  );
}

export function buildWageDelayNews(params: {
  day: number;
  club: CareerClub;
}): NewsItem {
  return newsItem(
    `news-wage-delay-${params.day}`,
    params.day,
    'clube',
    `Atraso salarial afeta o elenco do ${params.club.shortName} com caixa em ${formatNewsBRL(params.club.budget)}`,
    `O saldo negativo impediu o pagamento semanal em dia e reduziu o astral do vestiário. Dívida atual: ${formatNewsBRL(params.club.debt ?? 0)}.`,
  );
}

export function buildSaleNews(params: {
  day: number;
  season: number;
  club: CareerClub;
  player: Player;
  fee: number;
  buyerName: string;
  fanReason?: string;
}): NewsItem {
  const books = evaluateCareerClubFinances(params.club);
  const big = params.fee >= 5_000_000 || params.player.importance === 'Pilar';
  return newsItem(
    `news-sale-${params.season}-${params.day}-${params.player.id}`,
    params.day,
    big ? 'transferencias' : 'torcida',
    big
      ? `${params.club.shortName} vende ${params.player.name} ao ${params.buyerName} por ${formatNewsBRL(params.fee)}`
      : `Venda de ${params.player.name} ao ${params.buyerName} repercute no ${params.club.shortName}`,
    `${params.player.name} (${params.player.position}, OVR ${params.player.overall}) deixa o elenco e segue para o ${params.buyerName} por ${formatNewsBRL(params.fee)}. Caixa agora: ${formatNewsBRL(books.cash)}. Dívida: ${formatNewsBRL(books.debt)}.${params.fanReason ? ` ${params.fanReason}` : ''}`,
  );
}

export function buildBuyNews(params: {
  day: number;
  season: number;
  buyer: CareerClub;
  sellerName: string;
  player: Player;
  fee: number;
  extra?: string;
}): NewsItem {
  const books = evaluateCareerClubFinances(params.buyer);
  return newsItem(
    `news-buy-${params.season}-d${params.day}-${params.player.id}`,
    params.day,
    'transferencias',
    `Fechado: ${params.player.name} deixa o ${params.sellerName} e chega ao ${params.buyer.shortName}`,
    `Negociação de ${formatNewsBRL(params.fee)} por ${params.player.name} (${params.player.age} anos, ${params.player.position}, OVR ${params.player.overall}). Caixa do ${params.buyer.shortName}: ${formatNewsBRL(books.cash)}. Dívida: ${formatNewsBRL(books.debt)}.${params.extra ? ` ${params.extra}` : ''}`,
  );
}

export function buildDevelopmentNews(params: {
  day: number;
  index: number;
  reason: string;
}): NewsItem {
  const title = params.reason.replace(/\.$/, '');
  return newsItem(
    `news-dev-${params.day}-${params.index}`,
    params.day,
    'clube',
    title,
    params.reason,
  );
}

function isStockAcademyNews(item: NewsItem): boolean {
  const haystack = `${item.title} ${item.body}`.toLowerCase();
  return (
    haystack.includes('relatório inicial das categorias de base disponível') ||
    haystack.includes('cinco jovens promessas')
  );
}

function isStockDevelopmentNews(item: NewsItem): boolean {
  return item.title.trim().toLowerCase() === 'evolução nos treinos';
}

function rewriteAcademyNews(item: NewsItem, club: CareerClub): NewsItem {
  const youth = club.youthAcademy ?? [];
  const youthNames = youth.map((player) => player.name);
  if (youth.length === 0) {
    return {
      ...item,
      title: `Base do ${club.shortName} sem jovens disponíveis para promoção`,
      body: `O ${club.name} não tem atletas no Sub-20 neste momento.`,
    };
  }
  return {
    ...item,
    title: `${youth.length} ${youth.length === 1 ? 'jovem da base está' : 'jovens da base estão'} no ${club.shortName} para avaliação`,
    body: `Elenco Sub-20 disponível: ${youthNames.join(', ')}. Promoção ao profissional altera o elenco e a folha do clube.`,
  };
}

function rewriteDevelopmentNews(item: NewsItem, club: CareerClub): NewsItem {
  const reason = item.body?.trim();
  if (reason && !isPlaceholderNewsHeadline(reason)) {
    return {
      ...item,
      title: reason.replace(/\.$/, ''),
      body: reason,
    };
  }
  return {
    ...item,
    title: `Desenvolvimento registrado no elenco do ${club.shortName}`,
    body: reason || `A comissão do ${club.name} registrou evolução de atletas após o ciclo de treinos.`,
  };
}

export function rewriteStockCareerNews(state: GameState): GameState {
  const club = state.clubs.find((item) => item.id === state.userClubId);
  if (!club || !Array.isArray(state.news) || state.news.length === 0) return state;
  let changed = false;
  const news = state.news.map((item) => {
    if (isStockAcademyNews(item)) {
      changed = true;
      return rewriteAcademyNews(item, club);
    }
    if (isStockDevelopmentNews(item)) {
      changed = true;
      return rewriteDevelopmentNews(item, club);
    }
    return item;
  });
  return changed ? { ...state, news } : state;
}

