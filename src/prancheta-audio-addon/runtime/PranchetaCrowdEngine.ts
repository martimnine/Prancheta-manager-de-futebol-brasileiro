export interface CrowdTelemetry {
  resultado: 'vencendo' | 'empatando' | 'perdendo';
  minuto: number;
  importancia: 'normal' | 'classico' | 'final' | 'rebaixamento';
  rivalidade: number;
  desempenhoTime: number;
  momentoTemporada: 'inicio' | 'meio' | 'reta_final' | 'decisao';
}

export interface CrowdStateSnapshot {
  estadoDominante: string;
  nivelPressao: number;
  nivelTensao: number;
  decibeisEstimados: number;
  canticoSugerido: string;
  arquibancadaGrito: string | null;
}

const SPONTANEOUS_SHOUTS: Record<string, string[]> = {
  pressure: ['Bora virar!', 'Vamos pra cima!', 'Raça, time!', 'Não para de correr!'],
  tension: ['Acaba logo, juiz!', 'Segura essa bola!', 'Atenção na marcação!', 'Coração não aguenta!'],
  protest: ['Falta clara, juiz!', 'Olha o cartão!', 'Pênalti, juiz!', 'Cadê o VAR?!'],
  euphoria: ['É campeão!', 'Olê, olê, olê!', 'Que golaço!', 'Festa na arquibancada!'],
};

export class PranchetaCrowdEngine {
  private lastShoutAt = 0;

  public evaluate(
    input: CrowdTelemetry,
    clubInfo: { apelido: string; capacidade: number; canticos: string[] }
  ): CrowdStateSnapshot {
    const minuteFactor = input.minuto >= 85 ? 28 : input.minuto >= 75 ? 20 : input.minuto >= 60 ? 12 : 6;
    const stakesFactor =
      input.importancia === 'final'
        ? 30
        : input.importancia === 'rebaixamento'
          ? 26
          : input.importancia === 'classico'
            ? 24
            : 10;
    const seasonFactor =
      input.momentoTemporada === 'decisao'
        ? 14
        : input.momentoTemporada === 'reta_final'
          ? 10
          : input.momentoTemporada === 'meio'
            ? 5
            : 2;

    const rivalryBoost = Math.round(input.rivalidade * 0.18);
    const scoreUrgency =
      input.resultado === 'perdendo' ? 18 : input.resultado === 'empatando' ? 12 : 6;

    const nivelPressao = Math.max(
      18,
      Math.min(
        100,
        Math.round(
          minuteFactor + stakesFactor + seasonFactor + rivalryBoost + scoreUrgency - input.desempenhoTime * 0.12
        )
      )
    );

    const nivelTensao = Math.max(
      15,
      Math.min(
        100,
        Math.round(
          minuteFactor * 1.15 +
            stakesFactor * 0.95 +
            (input.resultado === 'empatando' ? 22 : input.resultado === 'perdendo' ? 20 : 8) +
            seasonFactor * 0.7
        )
      )
    );

    const decibeisEstimados = Math.round(
      72 + (nivelPressao / 100) * 34 + (clubInfo.capacidade > 50000 ? 4 : 0)
    );

    let estadoDominante = 'Apoio Cadenciado';
    let shoutBucket: keyof typeof SPONTANEOUS_SHOUTS = 'pressure';

    if (input.minuto >= 88 && input.resultado === 'empatando') {
      estadoDominante = 'Tensão Máxima — Estádio em Suspensão';
      shoutBucket = 'tension';
    } else if (
      input.minuto >= 78 &&
      input.resultado === 'perdendo' &&
      (input.importancia === 'final' || input.importancia === 'rebaixamento')
    ) {
      estadoDominante = 'Pressão Extrema — Caldeirão no Limite';
      shoutBucket = 'pressure';
    } else if (input.resultado === 'vencendo' && input.minuto >= 80) {
      estadoDominante = 'Euforia e Festa na Arquibancada';
      shoutBucket = 'euphoria';
    } else if (input.desempenhoTime < 40 && input.resultado === 'perdendo') {
      estadoDominante = 'Impaciência e Cobrança Forte';
      shoutBucket = 'protest';
    }

    const chants = clubInfo.canticos.length > 0 ? clubInfo.canticos : [`Vamos ${clubInfo.apelido}!`];
    const chantIdx = Math.floor(input.minuto / 15) % chants.length;

    let arquibancadaGrito: string | null = null;
    const now = Date.now();
    if (nivelPressao >= 72 && now - this.lastShoutAt > 16_000) {
      this.lastShoutAt = now;
      const pool = SPONTANEOUS_SHOUTS[shoutBucket];
      arquibancadaGrito = pool[Math.floor(Math.random() * pool.length)];
    }

    return {
      estadoDominante,
      nivelPressao,
      nivelTensao,
      decibeisEstimados,
      canticoSugerido: chants[chantIdx],
      arquibancadaGrito,
    };
  }
}
