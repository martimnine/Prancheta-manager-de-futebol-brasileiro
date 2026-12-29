import type { PlayerPosition } from '../../game/types';

export interface OpenFootballPlayerRow {
  shirtNumber?: number;
  name: string;
  position: PlayerPosition;
  birthYear?: number;
  nationality: string;
  clubName?: string;
}

export interface OpenFootballParsedTournament {
  title: string;
  season: number;
  teams: string[];
  matches: Array<{
    round: string;
    homeTeam: string;
    awayTeam: string;
    homeGoals?: number;
    awayGoals?: number;
  }>;
  players: OpenFootballPlayerRow[];
  sourceLicense: 'CC0-1.0';
  sourceUrl: string;
}

const POSITION_MAP: Record<string, PlayerPosition> = {
  GK: 'GK',
  G: 'GK',
  DF: 'CB',
  D: 'CB',
  CB: 'CB',
  LB: 'LB',
  RB: 'RB',
  MF: 'CM',
  M: 'CM',
  DM: 'DM',
  CM: 'CM',
  AM: 'AM',
  FW: 'ST',
  F: 'ST',
  LW: 'LW',
  RW: 'RW',
  ST: 'ST',
};

/**
 * Parser for public OpenFootball Football.TXT format (openfootball.github.io / openfootball/players CC0-1.0).
 * Handles tournament fixtures (`Round 1`, `Team A 2-1 Team B`) and squad lists (`(1) GK Alisson, b. 1992`).
 */
export function parseOpenFootballTxt(
  rawText: string,
  options?: { defaultNationality?: string; sourceUrl?: string }
): OpenFootballParsedTournament {
  const lines = rawText.split(/\r?\n/);
  let title = 'Competição OpenFootball';
  let season = 2026;
  let currentRound = 'Rodada 1';
  let currentTeam: string | undefined;
  const teamsSet = new Set<string>();
  const matches: OpenFootballParsedTournament['matches'] = [];
  const players: OpenFootballPlayerRow[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    // Title line: `= World Cup 2026` or `= Campeonato Brasileiro 2026`
    if (line.startsWith('=')) {
      const cleaned = line.replace(/^=+\s*/, '').trim();
      if (cleaned) {
        title = cleaned;
        const yearMatch = cleaned.match(/(19|20)\d{2}/);
        if (yearMatch) season = Number(yearMatch[0]);
      }
      continue;
    }

    // Round header: `» Matchday 1` or `Round 1` or `Group A`
    if (/^(»|Round|Matchday|Rodada|Group|Grupo|Quarter-finals|Semi-finals|Final)/i.test(line)) {
      currentRound = line.replace(/^»\s*/, '').trim();
      continue;
    }

    // Squad team header: `@ Brasil` or `[Brasil]`
    if (line.startsWith('@') || (line.startsWith('[') && line.endsWith(']'))) {
      currentTeam = line.replace(/^[@\[]\s*/, '').replace(/\]$/, '').trim();
      if (currentTeam) teamsSet.add(currentTeam);
      continue;
    }

    // Player row: `(1) GK Alisson Becker, b. 1992` or `10, FW, Neymar Jr, 1992, Brasil`
    const parenPlayer = line.match(/^\((\d+)\)\s+([A-Z]{1,3})\s+([^,]+?)(?:,\s*b\.\s*(\d{4}))?(?:,\s*(.+))?$/i);
    if (parenPlayer) {
      const shirtNumber = Number(parenPlayer[1]);
      const pos = POSITION_MAP[parenPlayer[2].toUpperCase()] ?? 'CM';
      const name = parenPlayer[3].trim();
      const birthYear = parenPlayer[4] ? Number(parenPlayer[4]) : undefined;
      const nationality = parenPlayer[5]?.trim() || currentTeam || options?.defaultNationality || 'Brasil';
      players.push({
        shirtNumber,
        name,
        position: pos,
        birthYear,
        nationality,
        clubName: currentTeam,
      });
      continue;
    }

    // Match line: `Flamengo 2-1 Palmeiras` or `Brasil v Argentina`
    const scoreMatch = line.match(/^([A-Za-zÀ-ÿ0-9 .'-]+?)\s+(\d+)\s*[-x:]\s*(\d+)\s+([A-Za-zÀ-ÿ0-9 .'-]+)$/);
    if (scoreMatch) {
      const homeTeam = scoreMatch[1].trim();
      const awayTeam = scoreMatch[4].trim();
      teamsSet.add(homeTeam);
      teamsSet.add(awayTeam);
      matches.push({
        round: currentRound,
        homeTeam,
        awayTeam,
        homeGoals: Number(scoreMatch[2]),
        awayGoals: Number(scoreMatch[3]),
      });
      continue;
    }

    const vsMatch = line.match(/^([A-Za-zÀ-ÿ0-9 .'-]+?)\s+(?:v|vs\.?|x)\s+([A-Za-zÀ-ÿ0-9 .'-]+)$/i);
    if (vsMatch) {
      const homeTeam = vsMatch[1].trim();
      const awayTeam = vsMatch[2].trim();
      teamsSet.add(homeTeam);
      teamsSet.add(awayTeam);
      matches.push({
        round: currentRound,
        homeTeam,
        awayTeam,
      });
    }
  }

  return {
    title,
    season,
    teams: Array.from(teamsSet),
    matches,
    players,
    sourceLicense: 'CC0-1.0',
    sourceUrl: options?.sourceUrl ?? 'https://openfootball.github.io/',
  };
}
