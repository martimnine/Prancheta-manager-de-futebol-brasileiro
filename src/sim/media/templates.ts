import type { DecisionResult, MediaStoryOutput } from '../types';
import type { SeededRng } from '../rng';

export interface MediaContext {
  currentDay: number;
  coachName: string;
  clubName: string;
  clubShort: string;
  oppName: string;
  oppShort: string;
  round: number;
  rank: number;
  won: boolean;
  lost: boolean;
  drew: boolean;
  goalsFor: number;
  goalsAgainst: number;
  streakWins: number;
  streakLosses: number;
  boardConfidence: number;
  supporterConfidence: number;
  starPlayerName?: string;
  formation?: string;
  tacticalStyle?: string;
  userPossession?: number;
  userShots?: number;
  recentMemorySummary?: string;
  recentMediaHistory: Array<{ key: string; day: number }>;
}

interface MediaTemplateDef {
  key: string;
  category: MediaStoryOutput['category'];
  condition: (ctx: MediaContext) => boolean;
  build: (ctx: MediaContext) => Omit<MediaStoryOutput, 'templateKey'>;
}

const TEMPLATES: MediaTemplateDef[] = [
  {
    key: 'streak_win_3',
    category: 'torcida',
    condition: (ctx) => ctx.won && ctx.streakWins >= 3,
    build: (ctx) => ({
      category: 'torcida',
      title: `Embalado! ${ctx.clubShort} soma ${ctx.streakWins} vitórias seguidas`,
      body: `Com moral em alta, o trabalho de ${ctx.coachName} colocou o ${ctx.clubName} na ${ctx.rank}ª posição após bater o ${ctx.oppShort} por ${ctx.goalsFor} x ${ctx.goalsAgainst}.`,
      pressPrompt: {
        question: `São ${ctx.streakWins} vitórias seguidas no campeonato. O ${ctx.clubShort} já briga pelo topo?`,
        options: [
          {
            id: 'humble',
            label: 'Ainda falta muita competição. Mantemos foco jogo a jogo.',
            moraleDelta: 2,
            boardDelta: 3,
            supporterDelta: 2,
            headline: `${ctx.coachName} prega pés no chão apesar da série invicta.`,
          },
          {
            id: 'ambitious',
            label: 'Esse grupo mostrou força e vai disputar cada ponto lá em cima.',
            moraleDelta: 4,
            boardDelta: 1,
            supporterDelta: 5,
            headline: `${ctx.coachName} assume ambição e inflama a torcida do ${ctx.clubShort}.`,
          },
        ],
      },
    }),
  },
  {
    key: 'crisis_loss_3',
    category: 'diretoria',
    condition: (ctx) => ctx.lost && ctx.streakLosses >= 2 && ctx.boardConfidence < 55,
    build: (ctx) => ({
      category: 'diretoria',
      title: `Pressão aumenta no CT após revés diante do ${ctx.oppShort}`,
      body: `Com ${ctx.streakLosses} derrotas recentes e confiança em ${ctx.boardConfidence}%, ${ctx.coachName} responde questionamentos sobre ajustes táticos no ${ctx.clubShort}.`,
      pressPrompt: {
        question: `Os últimos tropeços aumentaram a cobrança externa. O que precisa mudar para a próxima rodada?`,
        options: [
          {
            id: 'shield',
            label: 'Assumo a responsabilidade tática; o grupo trabalha sério para reagir.',
            moraleDelta: 4,
            boardDelta: 1,
            supporterDelta: 2,
            headline: `${ctx.coachName} blinda elenco durante momento delicado.`,
          },
          {
            id: 'demand',
            label: 'Precisamos de mais concentração e entrega competitiva nos 90 minutos.',
            moraleDelta: -1,
            boardDelta: 4,
            supporterDelta: 2,
            headline: `${ctx.coachName} cobra resposta imediata do elenco do ${ctx.clubShort}.`,
          },
        ],
      },
    }),
  },
  {
    key: 'top4_form',
    category: 'imprensa',
    condition: (ctx) => ctx.won && ctx.rank <= 4,
    build: (ctx) => ({
      category: 'imprensa',
      title: `${ctx.clubShort} consolida campanha no G4 após bater o ${ctx.oppShort}`,
      body: `A vitória por ${ctx.goalsFor} x ${ctx.goalsAgainst} mantém o ${ctx.clubName} entre os líderes na Rodada ${ctx.round}.${ctx.recentMemorySummary ? ` Embalado pela memória recente (${ctx.recentMemorySummary}), o grupo ganha ainda mais confiança.` : ''}`,
      pressPrompt: {
        question: `A equipe ocupa a ${ctx.rank}ª posição com desempenho sólido. Qual o diferencial hoje?`,
        options: [
          {
            id: 'tactical',
            label: 'A organização sem bola e a obediência tática do elenco fizeram diferença.',
            moraleDelta: 2,
            boardDelta: 3,
            supporterDelta: 2,
            headline: `${ctx.coachName} valoriza consistência coletiva no ${ctx.clubShort}.`,
          },
          {
            id: 'fans',
            label: 'A sintonia com a torcida nos empurra para competir em alto nível.',
            moraleDelta: 3,
            boardDelta: 1,
            supporterDelta: 5,
            headline: `${ctx.coachName} divide méritos com a arquibancada após vitória.`,
          },
        ],
      },
    }),
  },
  {
    key: 'star_impact',
    category: 'clube',
    condition: (ctx) => Boolean(ctx.starPlayerName) && ctx.won,
    build: (ctx) => ({
      category: 'clube',
      title: `Protagonismo de ${ctx.starPlayerName} desequilibra para o ${ctx.clubShort}`,
      body: `${ctx.starPlayerName} foi destaque na partida diante do ${ctx.oppShort} (${ctx.goalsFor} x ${ctx.goalsAgainst}) e ganha elogios da comissão.`,
      pressPrompt: {
        question: `Como equilibrar o protagonismo de ${ctx.starPlayerName} com a força do conjunto?`,
        options: [
          {
            id: 'collective',
            label: 'O brilho individual só aparece quando o coletivo funciona bem.',
            moraleDelta: 3,
            boardDelta: 2,
            supporterDelta: 2,
            headline: `${ctx.coachName} destaca equilíbrio coletivo em volta de ${ctx.starPlayerName}.`,
          },
          {
            id: 'trust_star',
            label: 'Jogadores decisivos merecem liberdade para criar no terço final.',
            moraleDelta: 4,
            boardDelta: 0,
            supporterDelta: 4,
            headline: `${ctx.coachName} exalta talento individual após Rodada ${ctx.round}.`,
          },
        ],
      },
    }),
  },
  {
    key: 'draw_tactical',
    category: 'competicoes',
    condition: (ctx) => ctx.drew,
    build: (ctx) => ({
      category: 'competicoes',
      title: `Igualdade tática marca ${ctx.clubShort} ${ctx.goalsFor} x ${ctx.goalsAgainst} ${ctx.oppShort}`,
      body: `As duas equipes alternaram momentos de domínio na Rodada ${ctx.round}, deixando o ${ctx.clubName} em ${ctx.rank}º lugar.`,
      pressPrompt: {
        question: `O empate deixa sensação de ponto ganho ou dois pontos perdidos?`,
        options: [
          {
            id: 'positive',
            label: 'Somar fora/diante de um adversário duro tem valor na tabela longa.',
            moraleDelta: 2,
            boardDelta: 2,
            supporterDelta: 1,
            headline: `${ctx.coachName} valoriza ponto somado na Rodada ${ctx.round}.`,
          },
          {
            id: 'critical',
            label: 'Criamos para vencer e vamos corrigir a pontaria nesta semana.',
            moraleDelta: 0,
            boardDelta: 2,
            supporterDelta: 3,
            headline: `${ctx.coachName} promete mais agressividade ofensiva na sequência.`,
          },
        ],
      },
    }),
  },
  {
    key: 'tactical_control_dominance',
    category: 'imprensa',
    condition: (ctx) => ctx.won && (ctx.userPossession ?? 0) >= 56,
    build: (ctx) => ({
      category: 'imprensa',
      title: `Domínio com a bola: ${ctx.clubShort} controla ${ctx.oppShort} (${ctx.userPossession}% posse)`,
      body: `Com o esquema ${ctx.formation ?? 'equilibrado'}, a equipe de ${ctx.coachName} impôs ritmo e venceu por ${ctx.goalsFor} x ${ctx.goalsAgainst}.`,
      pressPrompt: {
        question: `Com ${ctx.userPossession}% de posse no ${ctx.formation ?? 'sistema atual'}, o controle territorial passa a ser a marca do seu trabalho?`,
        options: [
          {
            id: 'control_plan',
            label: 'Sim. Quando ditamos o ritmo com a bola, reduzimos os riscos atrás.',
            moraleDelta: 2,
            boardDelta: 3,
            supporterDelta: 2,
            headline: `${ctx.coachName} defende modelo de posse no ${ctx.clubShort}.`,
          },
          {
            id: 'adaptable_plan',
            label: 'Sabemos ter a bola, mas ajustamos o plano conforme cada adversário.',
            moraleDelta: 3,
            boardDelta: 2,
            supporterDelta: 2,
            headline: `${ctx.coachName} destaca flexibilidade tática após triunfo.`,
          },
        ],
      },
    }),
  },
  {
    key: 'tactical_counter_efficiency',
    category: 'imprensa',
    condition: (ctx) => ctx.won && (ctx.userPossession ?? 50) <= 45,
    build: (ctx) => ({
      category: 'imprensa',
      title: `Eficiência vertical: ${ctx.clubShort} vence o ${ctx.oppShort} mesmo com menor posse`,
      body: `Organizado no ${ctx.formation ?? 'sistema tático'}, o ${ctx.clubName} foi letal nas transições e fechou o placar em ${ctx.goalsFor} x ${ctx.goalsAgainst}.`,
      pressPrompt: {
        question: `Mesmo com ${ctx.userPossession ?? 42}% de posse, sua equipe levou os 3 pontos. A estratégia reativa foi pensada para este duelo?`,
        options: [
          {
            id: 'compact_block',
            label: 'Fechamos os espaços certos e aceleramos no momento exato da retomada.',
            moraleDelta: 3,
            boardDelta: 3,
            supporterDelta: 2,
            headline: `${ctx.coachName} exalta disciplina defensiva e contra-ataque letal.`,
          },
          {
            id: 'want_more_ball',
            label: 'Eficiência contou hoje, mas queremos controlar mais o jogo em casa.',
            moraleDelta: 1,
            boardDelta: 2,
            supporterDelta: 3,
            headline: `${ctx.coachName} valoriza vitória e projeta evolução com a bola.`,
          },
        ],
      },
    }),
  },
  {
    key: 'post_match_general',
    category: 'imprensa',
    condition: () => true,
    build: (ctx) => ({
      category: 'imprensa',
      title: `${ctx.clubShort} fecha Rodada ${ctx.round} contra o ${ctx.oppShort}`,
      body: `${ctx.clubName} ocupa a ${ctx.rank}ª colocação após placar de ${ctx.goalsFor} x ${ctx.goalsAgainst}.${ctx.recentMemorySummary ? ` Contexto recente do clube: ${ctx.recentMemorySummary}.` : ''}`,
      pressPrompt: {
        question: `Após a Rodada ${ctx.round}${ctx.formation ? ` atuando no ${ctx.formation}` : ''}, qual o principal foco da comissão para a semana de treinos?`,
        options: [
          {
            id: 'work_week',
            label: 'Ajustar transição defensiva e recuperar os atletas fisicamente.',
            moraleDelta: 2,
            boardDelta: 3,
            supporterDelta: 1,
            headline: `${ctx.coachName} prioriza recuperação e ajustes semanais.`,
          },
          {
            id: 'push_forward',
            label: 'Manter a confiança lá em cima para buscar os 3 pontos no próximo jogo.',
            moraleDelta: 3,
            boardDelta: 1,
            supporterDelta: 3,
            headline: `${ctx.coachName} projeta postura ofensiva para o próximo duelo.`,
          },
        ],
      },
    }),
  },
];

/**
 * Generates contextual news & press question without repeating any template key used within the last 30 days.
 */
export function generateContextualMediaStory(
  ctx: MediaContext,
  rng?: SeededRng
): DecisionResult<MediaStoryOutput> {
  const recentKeys = new Set(
    ctx.recentMediaHistory
      .filter((entry) => ctx.currentDay - entry.day < 30)
      .map((entry) => entry.key)
  );

  const matching = TEMPLATES.filter(
    (t) => t.condition(ctx) && !recentKeys.has(t.key)
  );
  const fallbackPool = matching.length > 0 ? matching : TEMPLATES.filter((t) => t.condition(ctx));
  const picked =
    matching.length > 0
      ? matching[0]
      : rng?.pick(fallbackPool) ?? fallbackPool[fallbackPool.length - 1];

  const built = picked.build(ctx);
  return {
    value: {
      templateKey: picked.key,
      ...built,
    },
    reasons: [
      `Modelo "${picked.key}" selecionado pelas condições da rodada sem repetição nos últimos 30 dias.`,
    ],
  };
}
