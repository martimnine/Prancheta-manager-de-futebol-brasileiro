/**
 * Instruções avançadas reais do Prancheta (Cm16TeamInstructions).
 * Mapeadas para o formato visual do painel de controles da nova HUD.
 */
export interface AdvancedInstructionOption {
  id: string;
  label: string;
  tag: string;
}

export const ADVANCED_INSTRUCTION_OPTIONS: AdvancedInstructionOption[] = [
  { id: 'passing-curto', label: 'Passe Curto / Posse', tag: 'Posse' },
  { id: 'passing-direto', label: 'Jogo Direto', tag: 'Ataque' },
  { id: 'tackling-duro', label: 'Carrinhos Duro', tag: 'Defesa' },
  { id: 'attack-pontas', label: 'Foco nas Pontas', tag: 'Amplitude' },
  { id: 'attack-centro', label: 'Foco Central', tag: 'Ataque' },
  { id: 'marking-individual', label: 'Marcação Individual', tag: 'Defesa' },
  { id: 'offside-trap', label: 'Linha de Impedimento', tag: 'Defesa' },
  { id: 'counter-press', label: 'Contra-Pressão Pós-Perda', tag: 'Transição' },
];
