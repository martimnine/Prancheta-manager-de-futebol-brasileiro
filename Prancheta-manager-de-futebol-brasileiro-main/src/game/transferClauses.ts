import type { Club, ClubExtended, FinanceEntry, Player } from './types';

export type TransferClauseId = 'release' | 'sell_on' | 'installments' | 'appearance_bonus';
export type SellOnBasis = 'profit_only';
export type TransferSettlementTrigger = 'permanent_transfer';

export interface TransferClauseConfig {
  enabled: Record<TransferClauseId, boolean>;
  allowedSellOnRatesBps: readonly number[];
  sellOnBasis: SellOnBasis;
  releaseClauseMultipliers: readonly number[];
  maxSellOnRateBps: number;
  supportedSettlementTriggers: readonly TransferSettlementTrigger[];
  aiCanTriggerReleaseClause: boolean;
  labels: { sellOn: string; sellOnExplanation: string; release: string; releaseExplanation: string };
}

export const DEFAULT_TRANSFER_CLAUSE_CONFIG: TransferClauseConfig = {
  enabled: { release: true, sell_on: true, installments: false, appearance_bonus: false },
  allowedSellOnRatesBps: [0, 1_000, 1_500],
  sellOnBasis: 'profit_only',
  releaseClauseMultipliers: [2, 3],
  maxSellOnRateBps: 1_500,
  supportedSettlementTriggers: ['permanent_transfer'],
  aiCanTriggerReleaseClause: true,
  labels: {
    sellOn: 'Venda futura',
    sellOnExplanation: 'A porcentagem incide somente sobre a mais-valia da revenda; empréstimos não liquidam o direito.',
    release: 'Cláusula de liberação',
    releaseExplanation: 'É um preço de transferência permanente, não uma taxa de rescisão do contrato de trabalho.',
  },
};

const TRANSFER_CLAUSE_IDS: readonly TransferClauseId[] = ['release', 'sell_on', 'installments', 'appearance_bonus'];
const SUPPORTED_SETTLEMENT_TRIGGERS: readonly TransferSettlementTrigger[] = ['permanent_transfer'];
const LABEL_KEYS: readonly (keyof TransferClauseConfig['labels'])[] = ['sellOn', 'sellOnExplanation', 'release', 'releaseExplanation'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafePositiveMultiplier(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && Math.abs(value) <= Number.MAX_SAFE_INTEGER;
}

function hasStrictlyIncreasingUniqueValues(values: readonly number[]): boolean {
  return values.every((value, index) => index === 0 || value > values[index - 1]);
}

function normalizeNumberList(values: readonly number[]): number[] {
  return [...new Set(values)].sort((left, right) => left - right);
}

function normalizeTriggerList(values: readonly TransferSettlementTrigger[]): TransferSettlementTrigger[] {
  return [...new Set(values)].sort();
}

export function validateTransferClauseConfig(config: TransferClauseConfig): string[] {
  const errors: string[] = [];
  if (!isRecord(config)) return ['A configuração de cláusulas deve ser um objeto.'];

  const maxSellOnRateBps = config.maxSellOnRateBps;
  if (!Number.isSafeInteger(maxSellOnRateBps) || maxSellOnRateBps < 0 || maxSellOnRateBps > 10_000) {
    errors.push('maxSellOnRateBps deve estar entre 0 e 10.000.');
  }

  const rates = config.allowedSellOnRatesBps;
  if (!Array.isArray(rates) || rates.length === 0) {
    errors.push('allowedSellOnRatesBps deve ser uma lista não vazia.');
  } else {
    if (!rates.includes(0)) errors.push('allowedSellOnRatesBps deve incluir 0.');
    if (rates.some((rate) => !Number.isSafeInteger(rate) || rate < 0 || rate > (Number.isSafeInteger(maxSellOnRateBps) ? maxSellOnRateBps : 10_000))) {
      errors.push('As taxas sell-on devem ser inteiros seguros entre 0 e maxSellOnRateBps.');
    }
    if (!hasStrictlyIncreasingUniqueValues(rates)) errors.push('As taxas sell-on devem estar ordenadas e sem duplicatas.');
  }

  const multipliers = config.releaseClauseMultipliers;
  if (!Array.isArray(multipliers) || multipliers.length === 0) {
    errors.push('releaseClauseMultipliers deve ser uma lista não vazia.');
  } else {
    if (multipliers.some((multiple) => !isSafePositiveMultiplier(multiple))) errors.push('Multiplicadores de cláusula de liberação devem ser positivos e seguros.');
    if (!hasStrictlyIncreasingUniqueValues(multipliers)) errors.push('Os multiplicadores de cláusula de liberação devem estar ordenados e sem duplicatas.');
  }

  if (config.sellOnBasis !== 'profit_only') errors.push('A única base de sell-on implementada é profit_only.');

  const triggers = config.supportedSettlementTriggers;
  if (!Array.isArray(triggers) || triggers.length === 0) {
    errors.push('supportedSettlementTriggers deve ser uma lista não vazia.');
  } else {
    if (triggers.some((trigger) => !SUPPORTED_SETTLEMENT_TRIGGERS.includes(trigger))) errors.push('Há gatilhos de liquidação não suportados.');
    if (!triggers.includes('permanent_transfer')) errors.push('permanent_transfer é obrigatório para liquidar sell-on.');
    if (triggers.some((trigger, index) => index > 0 && trigger <= triggers[index - 1])) errors.push('supportedSettlementTriggers deve estar ordenado e sem duplicatas.');
  }

  if (!isRecord(config.enabled) || TRANSFER_CLAUSE_IDS.some((id) => typeof config.enabled[id] !== 'boolean')) {
    errors.push('enabled deve conter booleanos para todas as cláusulas suportadas.');
  } else if (config.enabled.installments || config.enabled.appearance_bonus) {
    errors.push('Parcelas e bônus por aparições permanecem desabilitados até terem ciclo financeiro completo.');
  }

  if (typeof config.aiCanTriggerReleaseClause !== 'boolean') errors.push('aiCanTriggerReleaseClause deve ser booleano.');
  if (!isRecord(config.labels) || LABEL_KEYS.some((key) => typeof config.labels[key] !== 'string')) {
    errors.push('labels deve conter textos para todas as cláusulas suportadas.');
  }
  return errors;
}

export function getTransferClauseConfig(overrides?: Partial<TransferClauseConfig>): TransferClauseConfig {
  const rawRates = Array.isArray(overrides?.allowedSellOnRatesBps) ? overrides.allowedSellOnRatesBps : DEFAULT_TRANSFER_CLAUSE_CONFIG.allowedSellOnRatesBps;
  const rawMultipliers = Array.isArray(overrides?.releaseClauseMultipliers) ? overrides.releaseClauseMultipliers : DEFAULT_TRANSFER_CLAUSE_CONFIG.releaseClauseMultipliers;
  const rawTriggers = Array.isArray(overrides?.supportedSettlementTriggers) ? overrides.supportedSettlementTriggers : DEFAULT_TRANSFER_CLAUSE_CONFIG.supportedSettlementTriggers;
  const config: TransferClauseConfig = {
    ...DEFAULT_TRANSFER_CLAUSE_CONFIG,
    ...overrides,
    allowedSellOnRatesBps: normalizeNumberList(rawRates),
    releaseClauseMultipliers: normalizeNumberList(rawMultipliers),
    supportedSettlementTriggers: normalizeTriggerList(rawTriggers),
    enabled: { ...DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled, ...(isRecord(overrides?.enabled) ? overrides.enabled : {}) } as TransferClauseConfig['enabled'],
    labels: { ...DEFAULT_TRANSFER_CLAUSE_CONFIG.labels, ...(isRecord(overrides?.labels) ? overrides.labels : {}) } as TransferClauseConfig['labels'],
  };
  const errors = validateTransferClauseConfig(config);
  if (errors.length > 0) throw new Error(`Configuração de cláusulas inválida: ${errors.join(' ')}`);
  return config;
}

export function validReleaseClauseAmount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

export function makeTransferSettlementId(day: number, playerId: string, sellerClubId: string, buyerClubId: string): string {
  return `transfer:${day}:${playerId}:${sellerClubId}:${buyerClubId}`;
}

export function settleSellOnTransfer(params: { player: Player; sellerClubId: string; buyerClubId: string; transferFee: number; transferId: string; day: number; clubs: Array<Club & ClubExtended>; finances: FinanceEntry[] }): { player: Player; clubs: Array<Club & ClubExtended>; finances: FinanceEntry[]; payment: number } {
  const right = params.player.contractClauses?.sellOn;
  if (!right || right.status !== 'pending' || right.trigger !== 'permanent_transfer' || !right.beneficiaryClubId || !Number.isSafeInteger(right.baseAmount) || right.baseAmount < 0 || !Number.isSafeInteger(right.rateBps) || right.rateBps <= 0 || right.rateBps > 10_000 || !Number.isSafeInteger(params.transferFee) || params.transferFee < 0) return { player: params.player, clubs: params.clubs, finances: params.finances, payment: 0 };
  const beneficiary = params.clubs.find((club) => club.id === right.beneficiaryClubId);
  const seller = params.clubs.find((club) => club.id === params.sellerClubId);
  if (!beneficiary || !seller || beneficiary.id === seller.id) return { player: params.player, clubs: params.clubs, finances: params.finances, payment: 0 };
  const settlementKey = params.transferId || makeTransferSettlementId(params.day, params.player.id, params.sellerClubId, params.buyerClubId);
  const debitRef = `sell-on:${settlementKey}:debit`;
  const creditRef = `sell-on:${settlementKey}:credit`;
  const nextPlayer: Player = { ...params.player, contractClauses: { ...params.player.contractClauses!, sellOn: { ...right, status: 'settled', settledTransferId: settlementKey } } };
  if (params.finances.some((entry) => entry.sourceRef === debitRef || entry.sourceRef === creditRef)) return { player: nextPlayer, clubs: params.clubs, finances: params.finances, payment: 0 };
  const payment = Math.floor((Math.max(0, params.transferFee - right.baseAmount) * right.rateBps) / 10_000);
  if (payment <= 0) return { player: nextPlayer, clubs: params.clubs, finances: params.finances, payment: 0 };
  const nextClubs = params.clubs.map((club) => club.id === seller.id ? { ...club, budget: club.budget - payment } : club.id === beneficiary.id ? { ...club, budget: club.budget + payment } : club);
  const amountLabel = `Sell-on (${(right.rateBps / 100).toLocaleString('pt-BR')}% da mais-valia): ${params.player.name}`;
  const nextFinances: FinanceEntry[] = [{ id: `fin-${debitRef}`, day: params.day, label: `${amountLabel} · repasse do ${seller.shortName}`, amount: -payment, clubId: seller.id, sourceRef: debitRef, category: 'transferencia' as const }, { id: `fin-${creditRef}`, day: params.day, label: `${amountLabel} · crédito ao ${beneficiary.shortName}`, amount: payment, clubId: beneficiary.id, sourceRef: creditRef, category: 'transferencia' as const }, ...params.finances].slice(0, 60);
  return { player: nextPlayer, clubs: nextClubs, finances: nextFinances, payment };
}
