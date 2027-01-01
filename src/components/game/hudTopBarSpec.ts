export type TopBarTabId =
  | 'gabinete'
  | 'elenco'
  | 'tatica'
  | 'mercado'
  | 'clube'
  | 'imprensa'
  | 'mundo';

export type HudVisualStateId =
  | 'aba-selecionada'
  | 'pre-jogo'
  | 'vitoria'
  | 'derrota'
  | 'mercado';

export interface TopBarTabItem {
  id: TopBarTabId;
  label: string;
  count?: number;
}

export interface HudStateSpec {
  id: HudVisualStateId;
  label: string;
  defaultTab: TopBarTabId;
  clubSubline: string;
  budgetText: string;
  dateText: string;
  continueLabel: string;
  ambientWash: string;
  accentGlow: string;
  accentColor: string;
  ctaStyleClass: string;
  budgetEmphasis: boolean;
  pressEmphasis: boolean;
  preGameGlow: boolean;
  description: string;
}

export const TOPBAR_TABS: TopBarTabItem[] = [
  {
    "id": "gabinete",
    "label": "Gabinete"
  },
  {
    "id": "elenco",
    "label": "Elenco"
  },
  {
    "id": "tatica",
    "label": "Tática"
  },
  {
    "id": "mercado",
    "label": "Mercado"
  },
  {
    "id": "clube",
    "label": "Clube"
  },
  {
    "id": "imprensa",
    "label": "Imprensa",
    "count": 6
  },
  {
    "id": "mundo",
    "label": "Mundo"
  }
];

export const HUD_STATE_SPECS: Record<HudVisualStateId, HudStateSpec> = {
  "aba-selecionada": {
    "id": "aba-selecionada",
    "label": "Aba selecionada",
    "defaultTab": "gabinete",
    "clubSubline": "Em pré-temporada",
    "budgetText": "R$ 58,0 mi",
    "dateText": "10 Jan",
    "continueLabel": "CONTINUAR",
    "ambientWash": "radial-gradient(ellipse 70% 55% at 35% 0%, rgba(220, 38, 38, 0.16) 0%, rgba(16, 185, 129, 0.08) 45%, transparent 78%)",
    "accentGlow": "rgba(244, 246, 245, 0.35)",
    "accentColor": "#F4F6F5",
    "ctaStyleClass": "bg-[#F4F6F5] hover:bg-white text-[#0B0E0D] shadow-[0_8px_28px_rgba(244,246,245,0.22)]",
    "budgetEmphasis": false,
    "pressEmphasis": false,
    "preGameGlow": false,
    "description": "Navegação flutuante sobre o estádio: vidro translúcido desliza suavemente para a aba em foco enquanto as demais recuam em transparência."
  },
  "pre-jogo": {
    "id": "pre-jogo",
    "label": "Pré-jogo",
    "defaultTab": "tatica",
    "clubSubline": "Em pré-temporada",
    "budgetText": "R$ 58,0 mi",
    "dateText": "10 Jan",
    "continueLabel": "CONTINUAR",
    "ambientWash": "radial-gradient(ellipse 70% 55% at 75% 0%, rgba(245, 158, 11, 0.20) 0%, rgba(220, 38, 38, 0.08) 50%, transparent 80%)",
    "accentGlow": "rgba(251, 191, 36, 0.45)",
    "accentColor": "#FCD34D",
    "ctaStyleClass": "bg-[#F5D061] hover:bg-[#FDE082] text-[#110D04] shadow-[0_8px_32px_rgba(245,158,11,0.34)]",
    "budgetEmphasis": false,
    "pressEmphasis": false,
    "preGameGlow": true,
    "description": "Clima de vestiário antes da partida: iluminação âmbar aquece o lado direito (10 Jan, +1d e CONTINUAR) com respiração luminosa sutil."
  },
  "vitoria": {
    "id": "vitoria",
    "label": "Vitória",
    "defaultTab": "gabinete",
    "clubSubline": "Em pré-temporada",
    "budgetText": "R$ 58,0 mi",
    "dateText": "10 Jan",
    "continueLabel": "CONTINUAR",
    "ambientWash": "radial-gradient(ellipse 75% 60% at 50% 0%, rgba(16, 185, 129, 0.24) 0%, rgba(52, 211, 153, 0.08) 48%, transparent 80%)",
    "accentGlow": "rgba(52, 211, 153, 0.45)",
    "accentColor": "#6EE7B7",
    "ctaStyleClass": "bg-[#6EE7B7] hover:bg-[#A7F3D0] text-[#051B12] shadow-[0_8px_32px_rgba(16,185,129,0.34)]",
    "budgetEmphasis": false,
    "pressEmphasis": false,
    "preGameGlow": false,
    "description": "Pós-jogo positivo: luz verde de gramado sob os refletores banha a barra e o botão CONTINUAR assume brilho esmeralda limpo."
  },
  "derrota": {
    "id": "derrota",
    "label": "Derrota",
    "defaultTab": "imprensa",
    "clubSubline": "Em pré-temporada",
    "budgetText": "R$ 58,0 mi",
    "dateText": "10 Jan",
    "continueLabel": "CONTINUAR",
    "ambientWash": "radial-gradient(ellipse 75% 55% at 55% 0%, rgba(220, 38, 38, 0.24) 0%, rgba(15, 23, 42, 0.14) 55%, transparent 82%)",
    "accentGlow": "rgba(248, 113, 113, 0.42)",
    "accentColor": "#FCA5A5",
    "ctaStyleClass": "bg-white/85 hover:bg-white text-[#0B0E0D] shadow-[0_8px_24px_rgba(0,0,0,0.45)]",
    "budgetEmphasis": false,
    "pressEmphasis": true,
    "preGameGlow": false,
    "description": "Tensão pós-derrota: brilho carmesim contido, foco automático em Imprensa (6) e redução de saturação no gatilho principal."
  },
  "mercado": {
    "id": "mercado",
    "label": "Mercado",
    "defaultTab": "mercado",
    "clubSubline": "Em pré-temporada",
    "budgetText": "R$ 58,0 mi",
    "dateText": "10 Jan",
    "continueLabel": "CONTINUAR",
    "ambientWash": "radial-gradient(ellipse 70% 55% at 62% 0%, rgba(16, 185, 129, 0.20) 0%, rgba(56, 189, 248, 0.08) 50%, transparent 80%)",
    "accentGlow": "rgba(52, 211, 153, 0.45)",
    "accentColor": "#6EE7B7",
    "ctaStyleClass": "bg-[#F4F6F5] hover:bg-white text-[#0B0E0D] shadow-[0_8px_28px_rgba(244,246,245,0.22)]",
    "budgetEmphasis": true,
    "pressEmphasis": false,
    "preGameGlow": false,
    "description": "Janela de transferências: o indicador flutuante pousa em Mercado e o valor R$ 58,0 mi recebe aura esmeralda suave sem caixas pesadas."
  }
};

export function resolveHudState(stateId: HudVisualStateId): HudStateSpec {
  return HUD_STATE_SPECS[stateId];
}
