export interface CareerMemoryRecord {
  id: string;
  tipo: string;
  rotuloTipo: string;
  fato: string;
  fraseProceduralExemplo: string;
  createdAt?: string;
}

export interface MatchSummaryInput {
  homeClub: string;
  awayClub: string;
  scoreHome: number;
  scoreAway: number;
  competition: string;
}

const STORAGE_KEY = 'prancheta_sound_universe_career_memory_v1';

export class PranchetaCareerMemory {
  private entries: CareerMemoryRecord[] = [];
  private matchupCounts: Record<string, number> = {};
  private homeUnbeatenStreak: Record<string, number> = {};
  private cleanSheetStreak: Record<string, number> = {};

  constructor(seedMemories: CareerMemoryRecord[] = []) {
    this.entries = [...seedMemories];
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        entries?: CareerMemoryRecord[];
        matchupCounts?: Record<string, number>;
        homeUnbeatenStreak?: Record<string, number>;
        cleanSheetStreak?: Record<string, number>;
      };
      if (Array.isArray(parsed.entries) && parsed.entries.length > 0) {
        this.entries = parsed.entries;
      }
      if (parsed.matchupCounts) this.matchupCounts = parsed.matchupCounts;
      if (parsed.homeUnbeatenStreak) this.homeUnbeatenStreak = parsed.homeUnbeatenStreak;
      if (parsed.cleanSheetStreak) this.cleanSheetStreak = parsed.cleanSheetStreak;
    } catch {
      // Ignore corrupted local storage
    }
  }

  private persist(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          entries: this.entries.slice(0, 60),
          matchupCounts: this.matchupCounts,
          homeUnbeatenStreak: this.homeUnbeatenStreak,
          cleanSheetStreak: this.cleanSheetStreak,
        })
      );
    } catch {
      // Storage quota full or unavailable
    }
  }

  public getRelevantHook(homeClub: string, awayClub: string): string | null {
    const key = [homeClub.toLowerCase(), awayClub.toLowerCase()].sort().join('::');
    const meetings = this.matchupCounts[key] ?? 0;
    if (meetings >= 2) {
      return `Esse já é o ${meetings + 1}º confronto entre ${homeClub} e ${awayClub} na temporada — ninguém mais guarda segredo tático.`;
    }

    const cleanSheets = this.cleanSheetStreak[homeClub.toLowerCase()] ?? 0;
    if (cleanSheets >= 3) {
      return `${homeClub} chega com ${cleanSheets} jogos seguidos sem sofrer gol em casa — confiança lá em cima na defesa.`;
    }

    if (this.entries.length === 0) return null;
    const picked = this.entries[Math.floor(Math.random() * this.entries.length)];
    return picked?.fraseProceduralExemplo ?? null;
  }

  public recordCompletedMatch(summary: MatchSummaryInput): void {
    const key = [summary.homeClub.toLowerCase(), summary.awayClub.toLowerCase()].sort().join('::');
    this.matchupCounts[key] = (this.matchupCounts[key] ?? 0) + 1;

    const homeKey = summary.homeClub.toLowerCase();
    if (summary.scoreHome >= summary.scoreAway) {
      this.homeUnbeatenStreak[homeKey] = (this.homeUnbeatenStreak[homeKey] ?? 0) + 1;
    } else {
      this.homeUnbeatenStreak[homeKey] = 0;
    }

    if (summary.scoreAway === 0) {
      this.cleanSheetStreak[homeKey] = (this.cleanSheetStreak[homeKey] ?? 0) + 1;
    } else {
      this.cleanSheetStreak[homeKey] = 0;
    }

    const resultText = `${summary.homeClub} ${summary.scoreHome} x ${summary.scoreAway} ${summary.awayClub} (${summary.competition})`;
    this.entries.unshift({
      id: `mem_match_${Date.now()}`,
      tipo: 'ultimos_resultados',
      rotuloTipo: 'Últimos resultados',
      fato: resultText,
      fraseProceduralExemplo: `Ainda está fresco na memória o último encontro: ${resultText}.`,
      createdAt: new Date().toISOString(),
    });

    this.persist();
  }

  public getAll(): CareerMemoryRecord[] {
    return [...this.entries];
  }
}
