import type {
  Club,
  Cm16TeamInstructions,
  DefensiveLine,
  FieldWidth,
  GameState,
  IndividualTrainingFocus,
  MatchTempo,
  Mentality,
  Player,
  PlayerDuty,
  PlayerPosition,
  Pressing,
  ScoutingAssignmentId,
  SlotRoleAssignment,
  StandingRow,
  TacticalStyle,
  TouchlineShoutId,
} from './types';
import { POSITION_LABEL_PT, getPositionFitScore } from './worldGenerator';
import { computeFreeAgentSigningBonus } from './marketDealsEngine';
import { SIM_FORMATION_SLOTS } from '../sim';

export interface PlayerRoleDef {
  id: string;
  label: string;
  shortLabel: string;
  position: PlayerPosition;
  allowedDuties: PlayerDuty[];
  defaultDuty: PlayerDuty;
  desc: string;
  keyAttrs: Array<'pac' | 'sho' | 'pas' | 'dri' | 'def' | 'phy' | 'vis' | 'dec' | 'ldr' | 'gk'>;
  attackWeight: number;
  midfieldWeight: number;
  defenseWeight: number;
}

export const DEFAULT_CM16_INSTRUCTIONS: Cm16TeamInstructions = {
  passingStyle: 'misto',
  tackling: 'normal',
  attackFocus: 'misto',
  marking: 'zona',
  offsideTrap: false,
  counterPress: false,
};

export const PLAYER_ROLES_BY_POSITION: Record<PlayerPosition, PlayerRoleDef[]> = {
  GK: [
    {
      id: 'gk_classico',
      label: 'Goleiro Clássico',
      shortLabel: 'Goleiro',
      position: 'GK',
      allowedDuties: ['defender'],
      defaultDuty: 'defender',
      desc: 'Protege a meta e prioriza segurança nas bolas paradas e chutes de perto.',
      keyAttrs: ['gk', 'dec', 'phy'],
      attackWeight: 0,
      midfieldWeight: 0,
      defenseWeight: 1.5,
    },
    {
      id: 'gk_libero',
      label: 'Goleiro-Líbero',
      shortLabel: 'G-Líbero',
      position: 'GK',
      allowedDuties: ['defender', 'apoiar'],
      defaultDuty: 'apoiar',
      desc: 'Joga adiantado para cortar lançamentos e iniciar a saída curta com os pés.',
      keyAttrs: ['gk', 'pas', 'pac', 'dec'],
      attackWeight: 0.2,
      midfieldWeight: 0.8,
      defenseWeight: 0.9,
    },
  ],
  CB: [
    {
      id: 'cb_classico',
      label: 'Zagueiro-Zagueiro',
      shortLabel: 'Zagueiro',
      position: 'CB',
      allowedDuties: ['defender'],
      defaultDuty: 'defender',
      desc: 'Foco absoluto em desarme, jogo aéreo e proteção direta da área.',
      keyAttrs: ['def', 'phy', 'dec'],
      attackWeight: 0,
      midfieldWeight: 0.2,
      defenseWeight: 1.6,
    },
    {
      id: 'cb_construtor',
      label: 'Zagueiro Construtor',
      shortLabel: 'Z-Constr.',
      position: 'CB',
      allowedDuties: ['defender', 'apoiar'],
      defaultDuty: 'defender',
      desc: 'Quebra linhas com passes verticais desde a defesa para acelerar a saída.',
      keyAttrs: ['def', 'pas', 'vis', 'dec'],
      attackWeight: 0.3,
      midfieldWeight: 1.0,
      defenseWeight: 1.1,
    },
    {
      id: 'cb_cobertura',
      label: 'Zagueiro de Cobertura',
      shortLabel: 'Cobertura',
      position: 'CB',
      allowedDuties: ['defender'],
      defaultDuty: 'defender',
      desc: 'Recua alguns metros para neutralizar bolas nas costas da linha alta.',
      keyAttrs: ['def', 'pac', 'dec'],
      attackWeight: 0,
      midfieldWeight: 0.3,
      defenseWeight: 1.4,
    },
  ],
  LB: [
    {
      id: 'lb_defensivo',
      label: 'Lateral Defensivo',
      shortLabel: 'Lat. Def',
      position: 'LB',
      allowedDuties: ['defender', 'apoiar'],
      defaultDuty: 'defender',
      desc: 'Fecha o corredor esquerdo e mantém linha de 4 sólida na transição.',
      keyAttrs: ['def', 'phy', 'pac'],
      attackWeight: 0.2,
      midfieldWeight: 0.4,
      defenseWeight: 1.4,
    },
    {
      id: 'lb_ala',
      label: 'Ala Ofensivo',
      shortLabel: 'Ala Esq',
      position: 'LB',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'atacar',
      desc: 'Chega à linha de fundo para cruzar e dar amplitude constante no ataque.',
      keyAttrs: ['pac', 'pas', 'dri', 'phy'],
      attackWeight: 1.3,
      midfieldWeight: 0.7,
      defenseWeight: 0.5,
    },
    {
      id: 'lb_invertido',
      label: 'Lateral Invertido',
      shortLabel: 'Lat. Inv',
      position: 'LB',
      allowedDuties: ['apoiar'],
      defaultDuty: 'apoiar',
      desc: 'Fecha por dentro no meio-campo durante a posse para gerar superioridade numérica.',
      keyAttrs: ['pas', 'vis', 'def', 'dec'],
      attackWeight: 0.5,
      midfieldWeight: 1.3,
      defenseWeight: 0.8,
    },
  ],
  RB: [
    {
      id: 'rb_defensivo',
      label: 'Lateral Defensivo',
      shortLabel: 'Lat. Def',
      position: 'RB',
      allowedDuties: ['defender', 'apoiar'],
      defaultDuty: 'defender',
      desc: 'Prioriza marcação individual sobre o ponta adversário e cobertura da zaga.',
      keyAttrs: ['def', 'phy', 'pac'],
      attackWeight: 0.2,
      midfieldWeight: 0.4,
      defenseWeight: 1.4,
    },
    {
      id: 'rb_ala',
      label: 'Ala Ofensivo',
      shortLabel: 'Ala Dir',
      position: 'RB',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'atacar',
      desc: 'Sobe em velocidade pelo corredor direito apoiando triangulações e cruzamentos.',
      keyAttrs: ['pac', 'pas', 'dri', 'phy'],
      attackWeight: 1.3,
      midfieldWeight: 0.7,
      defenseWeight: 0.5,
    },
    {
      id: 'rb_invertido',
      label: 'Lateral Invertido',
      shortLabel: 'Lat. Inv',
      position: 'RB',
      allowedDuties: ['apoiar'],
      defaultDuty: 'apoiar',
      desc: 'Atua como volante extra com a bola, protegendo contra-ataques rivais.',
      keyAttrs: ['pas', 'vis', 'def', 'dec'],
      attackWeight: 0.5,
      midfieldWeight: 1.3,
      defenseWeight: 0.8,
    },
  ],
  DM: [
    {
      id: 'dm_cao_guarda',
      label: 'Primeiro Volante (Cão de Guarda)',
      shortLabel: '1º Vol.',
      position: 'DM',
      allowedDuties: ['defender'],
      defaultDuty: 'defender',
      desc: 'Protege a entrada da área, intercepta passes e desarma sem abandonar a faixa central.',
      keyAttrs: ['def', 'phy', 'dec'],
      attackWeight: 0.1,
      midfieldWeight: 0.7,
      defenseWeight: 1.6,
    },
    {
      id: 'dm_regista',
      label: 'Regista (Armador Recuado)',
      shortLabel: 'Regista',
      position: 'DM',
      allowedDuties: ['defender', 'apoiar'],
      defaultDuty: 'apoiar',
      desc: 'Dita o ritmo do jogo desde trás com lançamentos longos e viradas de bola.',
      keyAttrs: ['pas', 'vis', 'dec', 'def'],
      attackWeight: 0.6,
      midfieldWeight: 1.6,
      defenseWeight: 0.7,
    },
  ],
  CM: [
    {
      id: 'cm_box_to_box',
      label: 'Meia Box-to-Box',
      shortLabel: 'Box-to-Box',
      position: 'CM',
      allowedDuties: ['apoiar'],
      defaultDuty: 'apoiar',
      desc: 'Atua de área a área: ajuda na marcação e aparece como elemento surpresa no ataque.',
      keyAttrs: ['phy', 'pas', 'def', 'sho'],
      attackWeight: 0.9,
      midfieldWeight: 1.2,
      defenseWeight: 0.9,
    },
    {
      id: 'cm_mezzala',
      label: 'Mezzala',
      shortLabel: 'Mezzala',
      position: 'CM',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'atacar',
      desc: 'Explora os meios-espaços entre o zagueiro e o lateral adversário.',
      keyAttrs: ['dri', 'pas', 'vis', 'pac'],
      attackWeight: 1.3,
      midfieldWeight: 1.1,
      defenseWeight: 0.4,
    },
    {
      id: 'cm_armador',
      label: 'Armador Central',
      shortLabel: 'Armador',
      position: 'CM',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'apoiar',
      desc: 'Centro criativo da equipe, buscando passes decisivos entrelinhas.',
      keyAttrs: ['pas', 'vis', 'dri', 'dec'],
      attackWeight: 1.0,
      midfieldWeight: 1.5,
      defenseWeight: 0.4,
    },
  ],
  AM: [
    {
      id: 'am_camisa10',
      label: 'Camisa 10 Clássico',
      shortLabel: 'Camisa 10',
      position: 'AM',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'atacar',
      desc: 'Flutua livremente atrás dos atacantes para criar assistências e chutes de média distância.',
      keyAttrs: ['vis', 'pas', 'dri', 'sho'],
      attackWeight: 1.4,
      midfieldWeight: 1.2,
      defenseWeight: 0.2,
    },
    {
      id: 'am_segundo_atacante',
      label: 'Segundo Atacante',
      shortLabel: '2º Atac.',
      position: 'AM',
      allowedDuties: ['atacar'],
      defaultDuty: 'atacar',
      desc: 'Ataca a área em velocidade para finalizar cruzamentos e rebotes.',
      keyAttrs: ['sho', 'pac', 'dri', 'dec'],
      attackWeight: 1.6,
      midfieldWeight: 0.6,
      defenseWeight: 0.2,
    },
  ],
  LW: [
    {
      id: 'lw_ponta_classico',
      label: 'Ponta Clássico',
      shortLabel: 'Ponta Esq',
      position: 'LW',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'atacar',
      desc: 'Abre o campo no 1x1 pela linha lateral para cruzar na medida.',
      keyAttrs: ['pac', 'dri', 'pas'],
      attackWeight: 1.3,
      midfieldWeight: 0.7,
      defenseWeight: 0.3,
    },
    {
      id: 'lw_atacante_interior',
      label: 'Atacante Interior',
      shortLabel: 'At. Inter.',
      position: 'LW',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'atacar',
      desc: 'Corta em diagonal para dentro usando a perna boa para finalizar no gol.',
      keyAttrs: ['sho', 'dri', 'pac', 'dec'],
      attackWeight: 1.6,
      midfieldWeight: 0.5,
      defenseWeight: 0.2,
    },
  ],
  RW: [
    {
      id: 'rw_ponta_classico',
      label: 'Ponta Clássico',
      shortLabel: 'Ponta Dir',
      position: 'RW',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'atacar',
      desc: 'Mantém amplitude máxima pela direita e aciona o centroavante com cruzamentos.',
      keyAttrs: ['pac', 'dri', 'pas'],
      attackWeight: 1.3,
      midfieldWeight: 0.7,
      defenseWeight: 0.3,
    },
    {
      id: 'rw_atacante_interior',
      label: 'Atacante Interior',
      shortLabel: 'At. Inter.',
      position: 'RW',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'atacar',
      desc: 'Diagonal agressiva para dentro buscando tabela curta e chute colocado.',
      keyAttrs: ['sho', 'dri', 'pac', 'dec'],
      attackWeight: 1.6,
      midfieldWeight: 0.5,
      defenseWeight: 0.2,
    },
  ],
  ST: [
    {
      id: 'st_matador',
      label: 'Centroavante Matador',
      shortLabel: 'Matador',
      position: 'ST',
      allowedDuties: ['atacar'],
      defaultDuty: 'atacar',
      desc: 'Vive na área adversária, focado em definir jogadas com um toque.',
      keyAttrs: ['sho', 'dec', 'phy'],
      attackWeight: 1.7,
      midfieldWeight: 0.3,
      defenseWeight: 0.1,
    },
    {
      id: 'st_pivo',
      label: 'Centroavante Pivô',
      shortLabel: 'Pivô',
      position: 'ST',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'apoiar',
      desc: 'Segura os zagueiros de costas para o gol e abre espaço para meias e pontas.',
      keyAttrs: ['phy', 'sho', 'pas', 'dec'],
      attackWeight: 1.3,
      midfieldWeight: 0.8,
      defenseWeight: 0.2,
    },
    {
      id: 'st_falso9',
      label: 'Falso 9',
      shortLabel: 'Falso 9',
      position: 'ST',
      allowedDuties: ['apoiar'],
      defaultDuty: 'apoiar',
      desc: 'Recua ao meio-campo arrastando zagueiros e filtrando passes para os pontas.',
      keyAttrs: ['pas', 'vis', 'dri', 'sho'],
      attackWeight: 1.2,
      midfieldWeight: 1.3,
      defenseWeight: 0.2,
    },
    {
      id: 'st_pressao',
      label: 'Atacante de Pressão',
      shortLabel: 'At. Press.',
      position: 'ST',
      allowedDuties: ['apoiar', 'atacar'],
      defaultDuty: 'atacar',
      desc: 'Pressiona a saída de bola adversária o tempo todo forçando erros na zaga.',
      keyAttrs: ['pac', 'phy', 'sho', 'def'],
      attackWeight: 1.3,
      midfieldWeight: 0.7,
      defenseWeight: 0.6,
    },
  ],
};

export function getDefaultRoleForPosition(pos: PlayerPosition): SlotRoleAssignment {
  const defs = PLAYER_ROLES_BY_POSITION[pos];
  const first = defs[0];
  return { roleId: first.id, duty: first.defaultDuty };
}

export function getRoleDefById(roleId: string, fallbackPos: PlayerPosition): PlayerRoleDef {
  const inPos = PLAYER_ROLES_BY_POSITION[fallbackPos].find((r) => r.id === roleId);
  if (inPos) return inPos;
  for (const list of Object.values(PLAYER_ROLES_BY_POSITION)) {
    const found = list.find((r) => r.id === roleId);
    if (found) return found;
  }
  return PLAYER_ROLES_BY_POSITION[fallbackPos][0];
}

export function computeRoleSuitability(player: Player, roleId: string, slotPos: PlayerPosition): number {
  const role = getRoleDefById(roleId, slotPos);
  const posFit = getPositionFitScore(player, slotPos);
  const attrAvg =
    role.keyAttrs.reduce((sum, key) => sum + (player.attributes[key] ?? 65), 0) /
    Math.max(1, role.keyAttrs.length);
  const normalizedAttr = Math.min(1, Math.max(0.45, attrAvg / 84));
  return Math.max(35, Math.min(100, Math.round(posFit * 62 + normalizedAttr * 38)));
}

export function computeCm16TacticalOverview(club: Club): {
  familiarity: number;
  avgRoleSuitability: number;
  attackBonus: number;
  midfieldBonus: number;
  defenseBonus: number;
  dutyCounts: { defender: number; apoiar: number; atacar: number };
  summaryNotes: string[];
} {
  const slots =
    club.customSlots && club.customSlots.length === 11
      ? club.customSlots.map((s) => s.role)
      : SIM_FORMATION_SLOTS[club.formation] ?? SIM_FORMATION_SLOTS['4-3-3'];
  const instructions = club.teamInstructions ?? DEFAULT_CM16_INSTRUCTIONS;

  let totalSuit = 0;
  let counted = 0;
  let atkSum = 0;
  let midSum = 0;
  let defSum = 0;
  const dutyCounts = { defender: 0, apoiar: 0, atacar: 0 };

  club.startingIds.forEach((id, idx) => {
    const p = club.players.find((pl) => pl.id === id);
    const slotPos = slots[idx] ?? p?.position ?? 'CM';
    if (!p) return;
    const assigned = club.slotRoles?.[idx] ?? getDefaultRoleForPosition(slotPos);
    const roleDef = getRoleDefById(assigned.roleId, slotPos);
    const suit = computeRoleSuitability(p, roleDef.id, slotPos);
    totalSuit += suit;
    counted++;
    dutyCounts[assigned.duty]++;

    const dutyAtk = assigned.duty === 'atacar' ? 0.35 : assigned.duty === 'apoiar' ? 0.1 : -0.15;
    const dutyDef = assigned.duty === 'defender' ? 0.35 : assigned.duty === 'apoiar' ? 0.1 : -0.15;
    atkSum += (roleDef.attackWeight + dutyAtk) * (suit / 100);
    midSum += roleDef.midfieldWeight * (suit / 100);
    defSum += (roleDef.defenseWeight + dutyDef) * (suit / 100);
  });

  const avgRoleSuitability = counted > 0 ? Math.round(totalSuit / counted) : 75;
  const baseCohesion = club.cohesion ?? 78;
  const familiarity = Math.max(
    45,
    Math.min(100, Math.round(baseCohesion * 0.65 + avgRoleSuitability * 0.35))
  );

  let attackBonus = Math.round((atkSum - 8.5) * 0.8);
  let midfieldBonus = Math.round((midSum - 8.0) * 0.8);
  let defenseBonus = Math.round((defSum - 7.5) * 0.8);

  if (instructions.passingStyle === 'curto') midfieldBonus += 2;
  if (instructions.passingStyle === 'direto') attackBonus += 2;
  if (instructions.tackling === 'duro') defenseBonus += 2;
  if (instructions.counterPress) {
    midfieldBonus += 2;
    attackBonus += 1;
  }
  if (instructions.offsideTrap) defenseBonus += 1;

  const summaryNotes: string[] = [];
  if (dutyCounts.atacar >= 5) {
    summaryNotes.push('Postura agressiva com 5+ tarefas de Ataque — alto poder de fogo, atenção à transição defensiva.');
  } else if (dutyCounts.defender >= 6) {
    summaryNotes.push('Bloco bem protegido com maioria em tarefa de Defesa — ideal para segurar pressão fora de casa.');
  } else {
    summaryNotes.push(
      `Equilíbrio saudável entre tarefas (${dutyCounts.defender} Def · ${dutyCounts.apoiar} Apoio · ${dutyCounts.atacar} Atq).`
    );
  }
  if (instructions.counterPress) {
    summaryNotes.push('Contra-pressão pós-perda ativa: recupera bolas altas (+meio), mas eleva desgaste físico.');
  }
  if (instructions.offsideTrap && club.defensiveLine === 'baixa') {
    summaryNotes.push('Aviso tático: Linha de Impedimento rende melhor com Linha Defensiva Média ou Alta.');
  }

  return {
    familiarity,
    avgRoleSuitability,
    attackBonus: Math.max(-5, Math.min(6, attackBonus)),
    midfieldBonus: Math.max(-5, Math.min(6, midfieldBonus)),
    defenseBonus: Math.max(-5, Math.min(6, defenseBonus)),
    dutyCounts,
    summaryNotes,
  };
}

/** CM16 Touchline Shouts (Gritos de Beira de Campo) */
export interface TouchlineShoutDef {
  id: TouchlineShoutId;
  label: string;
  shortLabel: string;
  desc: string;
  mentality?: Mentality;
  pressing?: Pressing;
  tempo?: MatchTempo;
  width?: FieldWidth;
  commentary: string;
  staminaCost: number;
}

export const TOUCHLINE_SHOUTS: TouchlineShoutDef[] = [
  {
    id: 'pressionar',
    label: 'Pressionar Mais',
    shortLabel: 'Pressão!',
    desc: 'Sobe a marcação e acelera a recuperação da bola (-2% fôlego).',
    pressing: 'alto',
    tempo: 'rapido',
    commentary: 'Beira de campo: treinador pede pressão alta imediata na saída adversária!',
    staminaCost: 2,
  },
  {
    id: 'posse',
    label: 'Cadenciar Posse',
    shortLabel: 'Cadenciar',
    desc: 'Acalma o ritmo, troca passes curtos e preserva fôlego.',
    mentality: 'equilibrada',
    pressing: 'medio',
    tempo: 'lento',
    commentary: 'Beira de campo: comando para valorizar a posse e esfriar o ímpeto rival.',
    staminaCost: -1,
  },
  {
    id: 'pelas_pontas',
    label: 'Explorar as Pontas',
    shortLabel: 'Pontas',
    desc: 'Abre a amplitude do time buscando ultrapassagens e cruzamentos.',
    width: 'aberta',
    mentality: 'ofensiva',
    commentary: 'Beira de campo: time abre os corredores laterais para atacar pelas pontas!',
    staminaCost: 1,
  },
  {
    id: 'contra_ataque',
    label: 'Contra-Ataque Letal',
    shortLabel: 'Contra-Atq',
    desc: 'Recua o bloco para atrair o rival e disparar em transição rápida.',
    mentality: 'defensiva',
    pressing: 'baixo',
    tempo: 'rapido',
    commentary: 'Beira de campo: bloco compactado pronto para ferir no contra-ataque em velocidade!',
    staminaCost: 0,
  },
  {
    id: 'retrancar',
    label: 'Fechar a Casinha',
    shortLabel: 'Retrancar',
    desc: 'Linhas compactas, ritmo lento e foco total em segurar o placar.',
    mentality: 'defensiva',
    pressing: 'baixo',
    tempo: 'lento',
    width: 'fechada',
    commentary: 'Beira de campo: equipe fecha os espaços na entrada da área para proteger o resultado.',
    staminaCost: -1,
  },
  {
    id: 'tudo_ou_nada',
    label: 'Tudo ou Nada!',
    shortLabel: 'Abafa!',
    desc: 'Pressão total ofensiva, ritmo máximo e linhas adiantadas (-3% fôlego).',
    mentality: 'ofensiva',
    pressing: 'alto',
    tempo: 'rapido',
    width: 'aberta',
    commentary: 'Beira de campo: TUDO OU NADA! Time se lança ao ataque em busca do gol!',
    staminaCost: 3,
  },
];

/** CM16 Half-Star Ability Ratings (1.0 - 5.0 stars relative to club squad average) */
export function computePlayerStars(
  overall: number,
  potential: number,
  clubAvgOverall: number
): { currentStars: number; potentialStars: number; currentLabel: string; potentialLabel: string } {
  const toStars = (val: number) => {
    const diff = val - clubAvgOverall;
    const raw = 3.0 + diff / 5.5;
    const snapped = Math.round(raw * 2) / 2;
    return Math.max(1, Math.min(5, snapped));
  };
  const currentStars = toStars(overall);
  const potentialStars = Math.max(currentStars, toStars(potential));
  const render = (n: number) => {
    const full = Math.floor(n);
    const half = n % 1 >= 0.5 ? 1 : 0;
    const empty = 5 - full - half;
    return '★'.repeat(full) + (half ? '⯨' : '') + '☆'.repeat(empty);
  };
  return {
    currentStars,
    potentialStars,
    currentLabel: render(currentStars),
    potentialLabel: render(potentialStars),
  };
}

export interface Cm16AttributeItem {
  key: string;
  label: string;
  value: number;
  boostedByTraining: boolean;
}

export interface Cm16AttributeGroups {
  tecnicos: Cm16AttributeItem[];
  mentais: Cm16AttributeItem[];
  fisicos: Cm16AttributeItem[];
}

export const INDIVIDUAL_TRAINING_LABELS: Record<
  IndividualTrainingFocus,
  { label: string; desc: string; boostedKeys: string[] }
> = {
  equilibrado: {
    label: 'Equilibrado (Padrão)',
    desc: 'Evolução uniforme respeitando a posição natural do atleta.',
    boostedKeys: [],
  },
  finalizacao: {
    label: 'Finalização e Chute',
    desc: 'Foco em Finalização, Chute de Longe e Cabeceio.',
    boostedKeys: ['sho', 'longShot', 'heading'],
  },
  passe_visao: {
    label: 'Passe e Criação',
    desc: 'Foco em Passe, Visão de Jogo, Cruzamento e Domínio.',
    boostedKeys: ['pas', 'vis', 'crossing', 'firstTouch'],
  },
  drible_velocidade: {
    label: 'Drible e Explosão',
    desc: 'Foco em Drible, Velocidade e Movimentação.',
    boostedKeys: ['dri', 'pac', 'movement'],
  },
  defesa_marcacao: {
    label: 'Desarme e Marcação',
    desc: 'Foco em Desarme, Marcação e Posicionamento.',
    boostedKeys: ['def', 'marking', 'dec'],
  },
  fisico_folego: {
    label: 'Força e Fôlego',
    desc: 'Foco em Fôlego, Força Física e Velocidade.',
    boostedKeys: ['phy', 'staminaAttr', 'pac'],
  },
  goleiro: {
    label: 'Reflexos de Goleiro',
    desc: 'Foco em Defesa de Goleiro, Posicionamento e Liderança.',
    boostedKeys: ['gk', 'dec', 'ldr'],
  },
};

export function getPlayerCm16AttributeGroups(player: Player): Cm16AttributeGroups {
  const a = player.attributes;
  const focus = player.individualTraining ?? 'equilibrado';
  const boosted = new Set(INDIVIDUAL_TRAINING_LABELS[focus].boostedKeys);
  const item = (key: string, label: string, value: number): Cm16AttributeItem => ({
    key,
    label,
    value: Math.max(1, Math.min(99, Math.round(value))),
    boostedByTraining: boosted.has(key),
  });

  const crossing = a.crossing ?? Math.round(a.pas * 0.85 + a.dri * 0.15);
  const longShot = a.longShot ?? Math.round(a.sho * 0.78 + a.phy * 0.22);
  const firstTouch = a.firstTouch ?? Math.round(a.dri * 0.65 + a.pas * 0.35);
  const heading = a.heading ?? Math.round(a.phy * 0.55 + (player.position === 'ST' ? a.sho : a.def) * 0.45);
  const movement = a.movement ?? Math.round(a.dec * 0.6 + a.pac * 0.4);
  const marking = a.marking ?? Math.round(a.def * 0.8 + a.dec * 0.2);
  const staminaAttr = a.staminaAttr ?? Math.round(a.phy * 0.7 + a.pac * 0.3);

  return {
    tecnicos: [
      item('sho', 'Finalização', a.sho),
      item('pas', 'Passe', a.pas),
      item('dri', 'Drible', a.dri),
      item('crossing', 'Cruzamento', crossing),
      item('firstTouch', 'Domínio', firstTouch),
      item('longShot', 'Chute de Longe', longShot),
      item('heading', 'Cabeceio', heading),
    ],
    mentais: [
      item('vis', 'Visão de Jogo', a.vis),
      item('dec', 'Decisão', a.dec),
      item('movement', 'Movimentação', movement),
      item('ldr', 'Liderança', a.ldr),
      item('marking', 'Marcação', marking),
    ],
    fisicos: [
      item('pac', 'Velocidade', a.pac),
      item('phy', 'Força Física', a.phy),
      item('staminaAttr', 'Resistência', staminaAttr),
      item('def', 'Desarme', a.def),
      item('gk', 'Reflexos (GK)', a.gk),
    ],
  };
}

/** CM16 Pre-Match Opposition Scout Report */
export interface OppositionScoutReport {
  opponentName: string;
  opponentShort: string;
  opponentFormation: Club['formation'];
  opponentStyle: TacticalStyle;
  opponentRank: number;
  recentForm: string[];
  avgOverall: number;
  keyPlayer: { name: string; position: PlayerPosition; overall: number; goals: number; assists: number } | null;
  strengths: string[];
  weaknesses: string[];
  counterRecommendation: {
    headline: string;
    detail: string;
    suggestedStyle: TacticalStyle;
    suggestedMentality: Mentality;
    suggestedPressing: Pressing;
    suggestedWidth: FieldWidth;
  };
}

export function buildOppositionScoutReport(
  userClub: Club,
  oppClub: Club,
  standings: StandingRow[]
): OppositionScoutReport {
  const rankIdx = standings.findIndex((s) => s.clubId === oppClub.id);
  const oppRank = rankIdx >= 0 ? rankIdx + 1 : 10;
  const oppRow = standings[rankIdx];
  const starters = oppClub.startingIds
    .map((id) => oppClub.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const pool = starters.length > 0 ? starters : oppClub.players;
  const avgOverall = Math.round(
    pool.reduce((sum, p) => sum + p.overall, 0) / Math.max(1, pool.length)
  );
  const userAvg = Math.round(
    userClub.players.reduce((sum, p) => sum + p.overall, 0) / Math.max(1, userClub.players.length)
  );

  const keyPlayerObj = [...pool].sort(
    (a, b) => b.overall + b.goals * 1.5 + b.assists - (a.overall + a.goals * 1.5 + a.assists)
  )[0];

  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (oppClub.tacticalStyle === 'posse' || oppClub.tacticalStyle === 'pressao_alta') {
    strengths.push('Controla bem a posse e pressiona a saída curta.');
    weaknesses.push('Deixa espaço nas costas dos laterais em transições rápidas.');
  } else if (oppClub.tacticalStyle === 'bloco_baixo' || oppClub.tacticalStyle === 'contra-ataque') {
    strengths.push('Defesa compacta e contra-ataque vertical perigoso.');
    weaknesses.push('Sofre quando enfrenta amplitude pelas pontas e chutes de fora.');
  } else {
    strengths.push(`Esquema ${oppClub.formation} equilibrado com boa organização coletiva.`);
    weaknesses.push('Vulnerável a pressão coordenada no meio-campo na 2ª etapa.');
  }

  const tiredOpp = pool.filter((p) => p.stamina < 76).length;
  if (tiredOpp >= 3) {
    weaknesses.push(`${tiredOpp} titulares adversários entram desgastados (<76% fôlego).`);
  }
  if (keyPlayerObj) {
    strengths.push(
      `Principal ameaça: ${keyPlayerObj.name} (${POSITION_LABEL_PT[keyPlayerObj.position]}, OVR ${keyPlayerObj.overall}).`
    );
  }

  let counterRecommendation: OppositionScoutReport['counterRecommendation'];
  if (oppClub.tacticalStyle === 'posse' || oppClub.tacticalStyle === 'pressao_alta') {
    counterRecommendation = {
      headline: 'Explorar Contra-Ataque Rápido',
      detail: 'Atrair a pressão rival e acionar velocidade nas costas da defesa alta.',
      suggestedStyle: 'contra-ataque',
      suggestedMentality: avgOverall > userAvg + 2 ? 'defensiva' : 'equilibrada',
      suggestedPressing: 'medio',
      suggestedWidth: 'aberta',
    };
  } else if (oppClub.tacticalStyle === 'bloco_baixo' || oppClub.formation === '5-4-1') {
    counterRecommendation = {
      headline: 'Abrir Pelas Laterais e Pressão Alta',
      detail: 'Alargar a defesa fechada com cruzamentos e recuperação imediata no campo rival.',
      suggestedStyle: 'pelas_laterais',
      suggestedMentality: 'ofensiva',
      suggestedPressing: 'alto',
      suggestedWidth: 'aberta',
    };
  } else if (userAvg >= avgOverall + 2) {
    counterRecommendation = {
      headline: 'Impor Posse e Controle Territorial',
      detail: 'Nosso elenco é tecnicamente superior: dominar o meio-campo reduz o risco.',
      suggestedStyle: 'posse',
      suggestedMentality: 'ofensiva',
      suggestedPressing: 'alto',
      suggestedWidth: 'normal',
    };
  } else {
    counterRecommendation = {
      headline: 'Pressão Coordenada e Equilíbrio',
      detail: 'Duelo parelho: compactação média e transições verticais bem trabalhadas.',
      suggestedStyle: 'equilibrado',
      suggestedMentality: 'equilibrada',
      suggestedPressing: 'medio',
      suggestedWidth: 'normal',
    };
  }

  return {
    opponentName: oppClub.name,
    opponentShort: oppClub.shortName,
    opponentFormation: oppClub.formation,
    opponentStyle: oppClub.tacticalStyle,
    opponentRank: oppRank,
    recentForm: oppRow?.recentForm ?? [],
    avgOverall,
    keyPlayer: keyPlayerObj
      ? {
          name: keyPlayerObj.name,
          position: keyPlayerObj.position,
          overall: keyPlayerObj.overall,
          goals: keyPlayerObj.goals,
          assists: keyPlayerObj.assists,
        }
      : null,
    strengths,
    weaknesses,
    counterRecommendation,
  };
}

/** CM16 Global Transfer Market Search */
export interface GlobalMarketPlayerRow {
  player: Player;
  clubId: string | null; // null = free agent
  clubName: string;
  clubShortName: string;
  askingPrice: number;
  currentStars: number;
  potentialStars: number;
  currentStarsLabel: string;
  potentialStarsLabel: string;
  isShortlisted: boolean;
}

export interface GlobalMarketFilters {
  query?: string;
  position?: PlayerPosition | 'ALL';
  minOverall?: number;
  maxAge?: number;
  maxPrice?: number;
  contractExpiringOnly?: boolean;
  freeAgentsOnly?: boolean;
  shortlistOnly?: boolean;
  sortBy?: 'overall' | 'potential' | 'price_asc' | 'age_asc';
}

export function searchGlobalTransferMarket(
  state: GameState,
  filters: GlobalMarketFilters = {}
): GlobalMarketPlayerRow[] {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const userAvg = Math.round(
    userClub.players.reduce((s, p) => s + p.overall, 0) / Math.max(1, userClub.players.length)
  );
  const shortlistSet = new Set(state.shortlistPlayerIds ?? []);
  const q = (filters.query ?? '').trim().toLowerCase();

  const rows: GlobalMarketPlayerRow[] = [];

  for (const p of state.freeAgents) {
    const bonus = computeFreeAgentSigningBonus(p);
    const stars = computePlayerStars(p.overall, p.potential, userAvg);
    rows.push({
      player: p,
      clubId: null,
      clubName: 'Sem Clube (Livre)',
      clubShortName: 'LIVRE',
      askingPrice: bonus,
      currentStars: stars.currentStars,
      potentialStars: stars.potentialStars,
      currentStarsLabel: stars.currentLabel,
      potentialStarsLabel: stars.potentialLabel,
      isShortlisted: shortlistSet.has(p.id),
    });
  }

  if (!filters.freeAgentsOnly) {
    for (const club of state.clubs) {
      if (club.id === state.userClubId) continue;
      for (const p of club.players) {
        if (p.loanedOut) continue;
        const mult = p.contractYears <= 1 ? 0.85 : p.transferListed ? 0.92 : 1.15;
        const askingPrice = Math.round(p.marketValue * mult);
        const stars = computePlayerStars(p.overall, p.potential, userAvg);
        rows.push({
          player: p,
          clubId: club.id,
          clubName: club.name,
          clubShortName: club.shortName,
          askingPrice,
          currentStars: stars.currentStars,
          potentialStars: stars.potentialStars,
          currentStarsLabel: stars.currentLabel,
          potentialStarsLabel: stars.potentialLabel,
          isShortlisted: shortlistSet.has(p.id),
        });
      }
    }
  }

  const filtered = rows.filter((r) => {
    if (filters.position && filters.position !== 'ALL' && r.player.position !== filters.position) {
      return false;
    }
    if (filters.minOverall && r.player.overall < filters.minOverall) return false;
    if (filters.maxAge && r.player.age > filters.maxAge) return false;
    if (filters.maxPrice && filters.maxPrice > 0 && r.askingPrice > filters.maxPrice) return false;
    if (filters.contractExpiringOnly && r.clubId !== null && r.player.contractYears > 1) return false;
    if (filters.shortlistOnly && !r.isShortlisted) return false;
    if (q) {
      const hay = `${r.player.name} ${r.clubName} ${POSITION_LABEL_PT[r.player.position]}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sortBy = filters.sortBy ?? 'overall';
  filtered.sort((a, b) => {
    if (sortBy === 'potential') return b.player.potential - a.player.potential || b.player.overall - a.player.overall;
    if (sortBy === 'price_asc') return a.askingPrice - b.askingPrice;
    if (sortBy === 'age_asc') return a.player.age - b.player.age || b.player.potential - a.player.potential;
    return b.player.overall - a.player.overall;
  });

  return filtered;
}

/** CM16 Scouting Network Assignments */
export interface ScoutingAssignmentDef {
  id: ScoutingAssignmentId;
  label: string;
  desc: string;
}

export const SCOUTING_ASSIGNMENTS: ScoutingAssignmentDef[] = [
  {
    id: 'promessas_sub21',
    label: 'Jovens Promessas (Sub-21)',
    desc: 'Atletas até 21 anos com teto de potencial elevado para revenda e titularidade futura.',
  },
  {
    id: 'titulares_prontos',
    label: 'Titulares Prontos (Impacto Imediato)',
    desc: 'Reforços experientes acima da média do elenco que cabem no orçamento.',
  },
  {
    id: 'fim_contrato',
    label: 'Oportunidades de Fim de Contrato',
    desc: 'Jogadores livres ou com 1 ano de vínculo disponíveis com desconto de mercado.',
  },
  {
    id: 'artilheiros',
    label: 'Artilheiros e Pontas Decisivos',
    desc: 'Atacantes e extremos com alto índice de Finalização e Drible.',
  },
  {
    id: 'defensores',
    label: 'Xerifes e Laterais Sólidos',
    desc: 'Zagueiros, laterais e volantes de forte poder de marcação.',
  },
  {
    id: 'meias_criativos',
    label: 'Armadores e Camisas 10',
    desc: 'Meias de passe refinado e visão acima da média para destravar defesas.',
  },
];

export interface ScoutAssignmentHit extends GlobalMarketPlayerRow {
  verdict: 'Prioridade' | 'Boa Opção' | 'Observar';
  reason: string;
}

export function runScoutingAssignment(
  state: GameState,
  assignmentId: ScoutingAssignmentId
): ScoutAssignmentHit[] {
  const userClub = state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
  const all = searchGlobalTransferMarket(state, {});

  let pool = all;
  if (assignmentId === 'promessas_sub21') {
    pool = all
      .filter((r) => r.player.age <= 21 && r.player.potential >= 76)
      .sort((a, b) => b.player.potential - a.player.potential);
  } else if (assignmentId === 'titulares_prontos') {
    pool = all
      .filter((r) => r.askingPrice <= Math.max(userClub.budget * 1.2, 8_000_000))
      .sort((a, b) => b.player.overall - a.player.overall);
  } else if (assignmentId === 'fim_contrato') {
    pool = all
      .filter((r) => r.clubId === null || r.player.contractYears <= 1)
      .sort((a, b) => b.player.overall - a.player.overall);
  } else if (assignmentId === 'artilheiros') {
    pool = all
      .filter((r) => r.player.position === 'ST' || r.player.position === 'LW' || r.player.position === 'RW')
      .sort((a, b) => b.player.attributes.sho + b.player.attributes.dri - (a.player.attributes.sho + a.player.attributes.dri));
  } else if (assignmentId === 'defensores') {
    pool = all
      .filter((r) => r.player.position === 'CB' || r.player.position === 'LB' || r.player.position === 'RB' || r.player.position === 'DM')
      .sort((a, b) => b.player.attributes.def + b.player.attributes.phy - (a.player.attributes.def + a.player.attributes.phy));
  } else if (assignmentId === 'meias_criativos') {
    pool = all
      .filter((r) => r.player.position === 'AM' || r.player.position === 'CM')
      .sort((a, b) => b.player.attributes.vis + b.player.attributes.pas - (a.player.attributes.vis + a.player.attributes.pas));
  }

  return pool.slice(0, 8).map((r) => {
    const affordable = r.askingPrice <= userClub.budget;
    const verdict: ScoutAssignmentHit['verdict'] =
      (r.currentStars >= 3.5 || r.potentialStars >= 4.5) && affordable
        ? 'Prioridade'
        : affordable || r.potentialStars >= 4
          ? 'Boa Opção'
          : 'Observar';
    const reason =
      r.clubId === null
        ? 'Livre no mercado — entra apenas por luvas e salário.'
        : r.player.age <= 21
          ? `Teto projetado ${r.player.potential} OVR (${r.potentialStarsLabel}).`
          : r.player.contractYears <= 1
            ? 'Último ano de contrato — clube aceita desconto.'
            : `Nível imediato ${r.player.overall} OVR (${r.currentStarsLabel}).`;
    return { ...r, verdict, reason };
  });
}
