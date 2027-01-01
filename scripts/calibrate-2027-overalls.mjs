#!/usr/bin/env node
/**
 * Calibrates player `overall` and `potential` (plus pre-seeded `attributes`,
 * `marketValue`, `weeklyWage`, `ratingProvenance` when present) in
 * `src/data/packs/privateRealWorld2027_1.json` (and `privateRealWorld2027.json`
 * if present and compatible) to realistic FIFA / EA FC / PES / BMPES tiers.
 *
 * Usage:
 *   node scripts/calibrate-2027-overalls.mjs --dry-run
 *   node scripts/calibrate-2027-overalls.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PRIMARY_PACK_PATH = path.join(ROOT, 'src', 'data', 'packs', 'privateRealWorld2027_1.json');
const SECONDARY_PACK_PATH = path.join(ROOT, 'src', 'data', 'packs', 'privateRealWorld2027.json');
const CURATED_FILES = [
  path.join(ROOT, 'scripts', 'curated-ratings-br-sa.json'),
  path.join(ROOT, 'scripts', 'curated-ratings-europe.json'),
];

const ARGS = new Set(process.argv.slice(2));
const DRY_RUN = ARGS.has('--dry-run');
const VERBOSE = ARGS.has('--verbose');

// ---------------------------------------------------------------------------
// Deterministic hashing & math utilities
// ---------------------------------------------------------------------------

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampFloat(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function fnv1a32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Returns deterministic float in [0, 1) from string key. */
function hashUnit(key) {
  // Mix bits with Murmur-like finalizer for uniform distribution
  let h = fnv1a32(key);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Deterministic approximate Gaussian in [-1, 1] (Irwin-Hall 3-sample). */
function hashBell(key) {
  const u1 = hashUnit(`${key}:a`);
  const u2 = hashUnit(`${key}:b`);
  const u3 = hashUnit(`${key}:c`);
  return ((u1 + u2 + u3) / 3) * 2 - 1;
}

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// ---------------------------------------------------------------------------
// Mirror of src/game/playerOverall.ts (source of truth for attribute overall)
// ---------------------------------------------------------------------------

const CORE_WEIGHTS = {
  GK: { gk: 0.52, def: 0.1, phy: 0.12, pac: 0.06, pas: 0.08, dec: 0.06, ldr: 0.06 },
  CB: { def: 0.3, phy: 0.22, pac: 0.14, heading: 0.08, marking: 0.08, dec: 0.06, ldr: 0.06, pas: 0.06 },
  LB: { pac: 0.22, def: 0.2, pas: 0.14, crossing: 0.1, dri: 0.1, phy: 0.1, marking: 0.08, staminaAttr: 0.06 },
  RB: { pac: 0.22, def: 0.2, pas: 0.14, crossing: 0.1, dri: 0.1, phy: 0.1, marking: 0.08, staminaAttr: 0.06 },
  DM: { def: 0.24, phy: 0.18, pas: 0.2, marking: 0.1, dec: 0.1, pac: 0.08, vis: 0.1 },
  CM: { pas: 0.26, vis: 0.16, dri: 0.14, pac: 0.12, sho: 0.1, def: 0.1, dec: 0.12 },
  AM: { pas: 0.24, dri: 0.22, vis: 0.18, sho: 0.12, pac: 0.1, dec: 0.08, firstTouch: 0.06 },
  LW: { pac: 0.24, dri: 0.22, sho: 0.14, pas: 0.14, crossing: 0.1, movement: 0.08, phy: 0.08 },
  RW: { pac: 0.24, dri: 0.22, sho: 0.14, pas: 0.14, crossing: 0.1, movement: 0.08, phy: 0.08 },
  ST: { sho: 0.3, phy: 0.16, pac: 0.16, dri: 0.12, heading: 0.08, movement: 0.08, firstTouch: 0.1 },
};

const POSITION_ADJUSTMENT = {
  GK: 3,
  CB: -2,
  LB: -1,
  RB: -1,
  DM: 0,
  CM: 4,
  AM: 0,
  LW: 0,
  RW: 0,
  ST: 0,
};

function calculateOverall(position, attrs) {
  const weights = CORE_WEIGHTS[position] ?? CORE_WEIGHTS.CM;
  let sum = 0;
  let totalWeight = 0;
  for (const [key, w] of Object.entries(weights)) {
    const v = attrs[key];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    sum += v * w;
    totalWeight += w;
  }
  const raw = totalWeight > 0 ? sum / totalWeight : 60;
  const normalized = raw - 4 + (POSITION_ADJUSTMENT[position] ?? 0);
  return Math.max(45, Math.min(96, Math.round(normalized)));
}

const ATTR_BOUNDS = {
  pac: [35, 98],
  sho: [30, 98],
  pas: [35, 98],
  dri: [35, 98],
  def: [26, 98],
  phy: [40, 98],
  vis: [35, 97],
  dec: [38, 97],
  ldr: [30, 96],
  gk: [15, 97],
  crossing: [30, 97],
  longShot: [30, 97],
  firstTouch: [35, 97],
  movement: [35, 97],
  staminaAttr: [40, 98],
  heading: [30, 97],
  marking: [26, 97],
};

function shiftAttributesToTarget(position, attrs, targetOverall) {
  const next = { ...attrs };
  const isGk = position === 'GK';
  for (let iter = 0; iter < 12; iter++) {
    const current = calculateOverall(position, next);
    const diff = targetOverall - current;
    if (diff === 0) break;
    const step = Math.abs(diff) > 3 ? Math.round(diff * 0.85) : Math.sign(diff);
    for (const [key, [minV, maxV]] of Object.entries(ATTR_BOUNDS)) {
      if (typeof next[key] !== 'number' || !Number.isFinite(next[key])) continue;
      if (key === 'gk' && !isGk) continue;
      next[key] = clamp(next[key] + step, minV, maxV);
    }
  }
  return next;
}

// ---------------------------------------------------------------------------
// Mirror of src/game/marketDealsEngine.ts economics curves
// ---------------------------------------------------------------------------

function computeRealisticMarketValue({ overall, age, potential, isYouth }) {
  const ovr = clamp(overall, 45, 99);
  const a = clamp(age, 15, 48);
  const ratingBase = Math.max(1, ovr - 42);
  const baseCurve = Math.pow(ratingBase, 2.32) * 900;
  const eliteMult = ovr <= 77 ? 1 : Math.pow(1.25, ovr - 77);
  const ageFactor =
    a <= 20 ? 1.30
    : a <= 23 ? 1.25
    : a <= 27 ? 1.10
    : a <= 29 ? 1.00
    : a <= 31 ? 0.90
    : a <= 33 ? 0.82
    : a <= 35 ? 0.62
    : 0.46;
  const potGap = potential !== undefined ? Math.max(0, Math.round(potential) - ovr) : 0;
  const potentialFactor = a <= 23 && potGap > 0 ? 1 + Math.min(0.24, potGap * 0.025) : 1;
  const youthDiscount = isYouth ? 0.85 : 1;

  let minFloor = 25_000;
  if (ovr >= 93) minFloor = a <= 31 ? 220_000_000 : 120_000_000;
  else if (ovr >= 90) minFloor = a <= 31 ? 130_000_000 : 75_000_000;
  else if (ovr >= 87) minFloor = a <= 32 ? 62_000_000 : 34_000_000;
  else if (ovr >= 84) minFloor = a <= 33 ? 19_000_000 : 11_000_000;
  else if (ovr >= 82) minFloor = a <= 33 ? 11_500_000 : 6_000_000;
  else if (ovr >= 80) minFloor = a <= 33 ? 7_500_000 : 3_800_000;

  const raw = Math.min(
    420_000_000,
    Math.max(minFloor, baseCurve * eliteMult * ageFactor * potentialFactor * youthDiscount)
  );
  if (raw >= 1_000_000) return Math.round(raw / 50_000) * 50_000;
  return Math.max(25_000, Math.round(raw / 10_000) * 10_000);
}

function computeRealisticWeeklyWage({ overall, age, marketValue, isYouth }) {
  const ovr = clamp(overall, 45, 99);
  const a = clamp(age, 15, 48);
  const youth = Boolean(isYouth);
  if (ovr <= 77) {
    const refVal =
      marketValue !== undefined && marketValue > 0
        ? marketValue
        : computeRealisticMarketValue({ overall: ovr, age: a, isYouth: youth });
    return Math.max(2_500, Math.round(refVal * 0.0052 + (youth ? 1_800 : 4_800)));
  }
  const agePrem = a <= 20 ? 0.82 : a <= 23 ? 0.92 : a <= 32 ? 1.05 : 0.92;
  const youthMult = youth ? 0.55 : 1;
  const rawWage = 30_000 * Math.pow(1.215, ovr - 78) * agePrem * youthMult;
  return Math.max(25_000, Math.round(rawWage / 1_000) * 1_000);
}

// ---------------------------------------------------------------------------
// League calibration profiles (FIFA / EA FC / PES / BMPES consensus targets)
// ---------------------------------------------------------------------------

const LEAGUE_PROFILES = {
  'real-eng-premier-2027': {
    label: 'Premier League',
    tier: 'europe_top5',
    starterBase: 78.2,
    refRep: 82,
    repSlope: 0.52,
    minFloor: 64,
    maxUncurated: 89,
    maxPotUncurated: 91,
  },
  'real-esp-laliga-2027': {
    label: 'La Liga',
    tier: 'europe_top5',
    starterBase: 77.2,
    refRep: 81,
    repSlope: 0.52,
    minFloor: 63,
    maxUncurated: 89,
    maxPotUncurated: 91,
  },
  'real-ita-seriea-2027': {
    label: 'Serie A Italiana',
    tier: 'europe_top5',
    starterBase: 76.8,
    refRep: 81,
    repSlope: 0.50,
    minFloor: 63,
    maxUncurated: 88,
    maxPotUncurated: 90,
  },
  'real-ger-bundesliga-2027': {
    label: 'Bundesliga',
    tier: 'europe_top5',
    starterBase: 76.8,
    refRep: 81,
    repSlope: 0.50,
    minFloor: 62,
    maxUncurated: 88,
    maxPotUncurated: 90,
  },
  'real-fra-ligue1-2027': {
    label: 'Ligue 1',
    tier: 'europe_top5',
    starterBase: 75.2,
    refRep: 78,
    repSlope: 0.50,
    minFloor: 61,
    maxUncurated: 88,
    maxPotUncurated: 90,
  },
  'real-br-serie-a-2027': {
    label: 'Brasileirão Série A',
    tier: 'br_a',
    starterBase: 73.2,
    refRep: 79,
    repSlope: 0.42,
    minFloor: 58,
    maxUncurated: 80,
    maxPotUncurated: 86,
  },
  'real-arg-primera-2027': {
    label: 'Liga Argentina',
    tier: 'sa_top',
    starterBase: 71.2,
    refRep: 74,
    repSlope: 0.38,
    minFloor: 56,
    maxUncurated: 79,
    maxPotUncurated: 85,
  },
  'real-conmebol-superliga-2027': {
    label: 'CONMEBOL Superliga',
    tier: 'sa_conmebol',
    starterBase: 72.2,
    refRep: 80,
    repSlope: 0.38,
    minFloor: 57,
    maxUncurated: 78,
    maxPotUncurated: 84,
  },
  'real-br-serie-b-2027': {
    label: 'Brasileirão Série B',
    tier: 'br_b',
    starterBase: 67.6,
    refRep: 70,
    repSlope: 0.36,
    minFloor: 54,
    maxUncurated: 76, // allows BOT(84)/INT(82) to stand out, while typical Série B stays <= 71
    maxPotUncurated: 83,
  },
  'real-br-serie-c-2027': {
    label: 'Brasileirão Série C',
    tier: 'br_c',
    starterBase: 62.6,
    refRep: 64,
    repSlope: 0.34,
    minFloor: 51,
    maxUncurated: 68,
    maxPotUncurated: 76,
  },
  'real-br-serie-d-2027': {
    label: 'Brasileirão Série D',
    tier: 'br_d',
    starterBase: 57.6,
    refRep: 55,
    repSlope: 0.34,
    minFloor: 48,
    maxUncurated: 63,
    maxPotUncurated: 72,
  },
};

const DEFAULT_LEAGUE_PROFILE = {
  label: 'Outra Liga',
  tier: 'other',
  starterBase: 68.0,
  refRep: 70,
  repSlope: 0.40,
  minFloor: 52,
  maxUncurated: 78,
  maxPotUncurated: 84,
};

function getLeagueProfile(competitionId) {
  return LEAGUE_PROFILES[competitionId] ?? DEFAULT_LEAGUE_PROFILE;
}

// ---------------------------------------------------------------------------
// Curated ratings loader (supports array, wrapper object, or map formats)
// ---------------------------------------------------------------------------

function extractCuratedEntries(raw, sourceFile) {
  const entries = [];
  const pushEntry = (item, fallbackKey = null) => {
    if (!item || typeof item !== 'object') return;
    const ovr = item.overall ?? item.ovr ?? item.rating;
    if (typeof ovr !== 'number' || !Number.isFinite(ovr)) return;
    const pot = item.potential ?? item.pot;
    entries.push({
      id: typeof item.id === 'string' ? item.id.trim() : undefined,
      name: typeof item.name === 'string' ? item.name.trim() : fallbackKey && !fallbackKey.includes('-pl-') ? fallbackKey : undefined,
      clubId: typeof item.clubId === 'string' ? item.clubId.trim() : undefined,
      club: typeof item.club === 'string' ? item.club.trim() : typeof item.clubName === 'string' ? item.clubName.trim() : undefined,
      shortName: typeof item.shortName === 'string' ? item.shortName.trim() : undefined,
      overall: clamp(ovr, 45, 96),
      potential: typeof pot === 'number' && Number.isFinite(pot) ? clamp(pot, clamp(ovr, 45, 96), 97) : undefined,
      sourceFile: path.basename(sourceFile),
    });
  };

  if (Array.isArray(raw)) {
    for (const item of raw) pushEntry(item);
  } else if (raw && typeof raw === 'object') {
    const list = raw.players ?? raw.ratings ?? raw.entries ?? raw.curated;
    if (Array.isArray(list)) {
      for (const item of list) pushEntry(item);
    } else {
      for (const [key, val] of Object.entries(raw)) {
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          if (key.startsWith('2027-pl-') || key.startsWith('real-pl-') || key.startsWith('real-fa-')) {
            pushEntry({ id: key, ...val });
          } else {
            pushEntry(val, key);
          }
        }
      }
    }
  }
  return entries;
}

function loadCuratedIndex() {
  const byId = new Map();
  const byNameAndClub = new Map();
  const byName = new Map();
  const loadedFiles = [];
  let totalEntries = 0;

  for (const filePath of CURATED_FILES) {
    if (!fs.existsSync(filePath)) continue;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const entries = extractCuratedEntries(raw, filePath);
    loadedFiles.push({ file: path.basename(filePath), count: entries.length });
    totalEntries += entries.length;

    for (const entry of entries) {
      if (entry.id) {
        byId.set(entry.id, entry);
      }
      if (entry.name) {
        const normName = normalizeText(entry.name);
        if (entry.clubId) {
          byNameAndClub.set(`${normName}|id:${entry.clubId}`, entry);
        }
        if (entry.club) {
          byNameAndClub.set(`${normName}|club:${normalizeText(entry.club)}`, entry);
        }
        if (entry.shortName) {
          byNameAndClub.set(`${normName}|short:${normalizeText(entry.shortName)}`, entry);
        }
        if (!byName.has(normName)) byName.set(normName, []);
        byName.get(normName).push(entry);
      }
    }
  }

  return { byId, byNameAndClub, byName, loadedFiles, totalEntries };
}

function findCuratedForPlayer(player, club, curatedIndex, nameCountsInPack) {
  if (curatedIndex.byId.has(player.id)) {
    return curatedIndex.byId.get(player.id);
  }
  const normName = normalizeText(player.name);
  if (club) {
    const byCid = curatedIndex.byNameAndClub.get(`${normName}|id:${club.id}`);
    if (byCid) return byCid;
    const byCName = curatedIndex.byNameAndClub.get(`${normName}|club:${normalizeText(club.name)}`);
    if (byCName) return byCName;
    if (club.shortName) {
      const byShort = curatedIndex.byNameAndClub.get(`${normName}|short:${normalizeText(club.shortName)}`);
      if (byShort) return byShort;
    }
  }
  const candidates = curatedIndex.byName.get(normName);
  if (!candidates || candidates.length === 0) return null;
  // Only match by name alone if the curated entry didn't restrict to another club
  // and either the name is unique in the pack or there's an unrestricted entry.
  const unrestricted = candidates.filter((c) => !c.clubId && !c.club && !c.shortName);
  if (unrestricted.length === 1 && (nameCountsInPack.get(normName) ?? 0) === 1) {
    return unrestricted[0];
  }
  return null;
}

// ---------------------------------------------------------------------------
// Age curves & squad hierarchy
// ---------------------------------------------------------------------------

function ageOverallAdjustment(age, position) {
  const isLatePeak = position === 'GK' || position === 'CB';
  if (age <= 17) return -5.0;
  if (age === 18) return -4.0;
  if (age === 19) return -2.8;
  if (age === 20) return -1.8;
  if (age === 21) return -0.9;
  if (age <= 23) return -0.1;
  if (age <= 29) return 0.7;
  if (age <= 31) return isLatePeak ? 0.6 : 0.2;
  if (age <= 33) return isLatePeak ? 0.1 : -0.5;
  if (age <= 35) return position === 'GK' ? -0.4 : -1.3;
  return position === 'GK' ? -1.0 : -2.3;
}

function ageStarterAffinity(age, position) {
  const isLatePeak = position === 'GK' || position === 'CB';
  if (age <= 17) return -4.5;
  if (age === 18) return -3.6;
  if (age === 19) return -2.6;
  if (age === 20) return -1.5;
  if (age === 21) return -0.5;
  if (age <= 23) return 0.6;
  if (age <= 29) return 2.2;
  if (age <= 32) return isLatePeak ? 1.8 : 1.0;
  if (age <= 34) return isLatePeak ? 0.8 : -0.3;
  return position === 'GK' ? 0.0 : -1.8;
}

function computePotential(overall, age, club, leagueProfile, playerId, isYouth) {
  if (age >= 30) return overall;
  const rep = club?.reputation ?? 68;
  const youthStr = club?.youthStrength ?? rep;
  // Talent roll in [0, 1)
  const talentRoll = hashUnit(`pot:${playerId}`);
  const clubBonus = clampFloat((youthStr - 70) / 14, -1.5, 2.2);

  let gain = 0;
  if (age <= 17) {
    gain = 10.5 + talentRoll * 5.0 + clubBonus;
  } else if (age === 18) {
    gain = 9.5 + talentRoll * 5.0 + clubBonus;
  } else if (age === 19) {
    gain = 8.5 + talentRoll * 4.5 + clubBonus * 0.9;
  } else if (age === 20) {
    gain = 7.0 + talentRoll * 4.5 + clubBonus * 0.8;
  } else if (age === 21) {
    gain = 5.5 + talentRoll * 4.0 + clubBonus * 0.6;
  } else if (age === 22) {
    gain = 4.0 + talentRoll * 3.5 + clubBonus * 0.4;
  } else if (age === 23) {
    gain = 2.8 + talentRoll * 3.0 + clubBonus * 0.25;
  } else if (age <= 25) {
    gain = 1.2 + talentRoll * 2.5;
  } else if (age <= 27) {
    gain = talentRoll * 1.8;
  } else {
    // 28-29
    gain = talentRoll > 0.72 ? 1 : 0;
  }

  if (isYouth && age <= 20) {
    gain += 1.0;
  }

  const maxPotCap = Math.max(
    overall,
    Math.min(
      leagueProfile.maxPotUncurated,
      Math.round((club?.reputation ?? 70) + (leagueProfile.tier === 'europe_top5' ? 0 : 1))
    )
  );
  // Ensure young prospects at elite academies can reach target bands (82-90 EU, 77-86 BR A)
  const effectiveCap = Math.min(93, Math.max(maxPotCap, leagueProfile.maxPotUncurated - (rep < 80 ? 3 : 0)));
  return clamp(overall + Math.round(gain), overall, Math.max(overall, effectiveCap));
}

// Position slots for a balanced 11-player starting XI
const STARTING_SLOTS = [
  ['GK'],
  ['CB'],
  ['CB'],
  ['LB'],
  ['RB'],
  ['DM', 'CM'],
  ['CM', 'DM', 'AM'],
  ['AM', 'CM'],
  ['LW', 'RW', 'AM'],
  ['RW', 'LW', 'AM'],
  ['ST'],
];

function computeClubStarterCenter(club, leagueProfile) {
  const repDelta = (club.reputation - leagueProfile.refRep) * leagueProfile.repSlope;
  return leagueProfile.starterBase + repDelta;
}

function calibrateClubSquad(club, squadPlayers, leagueProfile, curatedMap) {
  const clubStarterCenter = computeClubStarterCenter(club, leagueProfile);
  // Soft cap per club so lower-rep clubs in a strong league don't overshoot their tier
  const clubMaxUncurated = Math.min(
    leagueProfile.maxUncurated,
    Math.round(clubStarterCenter + 4.5)
  );

  const youthPlayers = squadPlayers.filter((p) => Boolean(p.isYouthProspect));
  const seniorPlayers = squadPlayers.filter((p) => !p.isYouthProspect);

  // Score each senior player to determine internal squad hierarchy
  const scoredSeniors = seniorPlayers.map((p) => {
    const curated = curatedMap.get(p.id);
    const talentHash = hashBell(`rank:${p.id}`) * 3.8;
    const rankScore = curated
      ? curated.overall * 10 // curated stars naturally anchor the XI
      : 50 + ageStarterAffinity(p.age, p.position) + talentHash;
    return { player: p, curated, rankScore };
  });

  // Select 11 starters by positional slots
  const starterIds = new Set();
  const available = [...scoredSeniors].sort((a, b) => b.rankScore - a.rankScore);

  for (const allowedPositions of STARTING_SLOTS) {
    const pick = available.find(
      (item) => !starterIds.has(item.player.id) && allowedPositions.includes(item.player.position)
    );
    if (pick) starterIds.add(pick.player.id);
  }
  // Fill any unfilled starter slots with best remaining outfield players
  for (const item of available) {
    if (starterIds.size >= 11) break;
    if (!starterIds.has(item.player.id) && item.player.position !== 'GK') {
      starterIds.add(item.player.id);
    }
  }
  for (const item of available) {
    if (starterIds.size >= 11) break;
    if (!starterIds.has(item.player.id)) {
      starterIds.add(item.player.id);
    }
  }

  const starters = available.filter((x) => starterIds.has(x.player.id));
  const nonStarters = available.filter((x) => !starterIds.has(x.player.id));

  const results = new Map();

  // Assign Starters: Top 2-3 are Key Pillars (+2 to +4), rest are Core Starters (-2 to +1.8)
  starters.forEach((item, idx) => {
    const p = item.player;
    if (item.curated) {
      const ovr = item.curated.overall;
      const pot =
        item.curated.potential ??
        computePotential(ovr, p.age, club, leagueProfile, p.id, false);
      results.set(p.id, { overall: ovr, potential: Math.max(ovr, pot), role: 'curated', squadTier: 'starter' });
      return;
    }

    const jitter = hashBell(`ovr:${p.id}`) * 1.4;
    let roleOffset;
    if (idx === 0) roleOffset = 3.2;
    else if (idx === 1) roleOffset = 2.4;
    else if (idx === 2) roleOffset = 1.6;
    else if (idx <= 6) roleOffset = 0.4 - (idx - 3) * 0.35;
    else roleOffset = -1.0 - (idx - 7) * 0.45;

    const ageAdj = ageOverallAdjustment(p.age, p.position) * 0.55;
    const rawOvr = clubStarterCenter + roleOffset + ageAdj + jitter;
    const overall = clamp(rawOvr, leagueProfile.minFloor, clubMaxUncurated);
    const potential = computePotential(overall, p.age, club, leagueProfile, p.id, false);
    results.set(p.id, { overall, potential, role: 'calibrated', squadTier: 'starter' });
  });

  // Assign Non-Starters: First 7 are Rotation (-2.5 to -5.5), rest are Reserves (-5.5 to -9.5)
  nonStarters.forEach((item, idx) => {
    const p = item.player;
    if (item.curated) {
      const ovr = item.curated.overall;
      const pot =
        item.curated.potential ??
        computePotential(ovr, p.age, club, leagueProfile, p.id, false);
      results.set(p.id, { overall: ovr, potential: Math.max(ovr, pot), role: 'curated', squadTier: 'reserve' });
      return;
    }

    const jitter = hashBell(`ovr:${p.id}`) * 1.6;
    const isRotation = idx < 7;
    const progress = isRotation
      ? idx / Math.max(1, Math.min(7, nonStarters.length) - 1)
      : Math.min(1, (idx - 7) / Math.max(1, nonStarters.length - 8));

    const roleOffset = isRotation
      ? -2.8 - progress * 2.4 // -2.8 to -5.2
      : -5.5 - progress * 3.4; // -5.5 to -8.9

    const ageAdj = ageOverallAdjustment(p.age, p.position) * 0.7;
    const rawOvr = clubStarterCenter + roleOffset + ageAdj + jitter;
    const reserveCap = Math.max(leagueProfile.minFloor, Math.round(clubStarterCenter - 1.5));
    const overall = clamp(rawOvr, leagueProfile.minFloor, reserveCap);
    const potential = computePotential(overall, p.age, club, leagueProfile, p.id, false);
    results.set(p.id, { overall, potential, role: 'calibrated', squadTier: 'reserve' });
  });

  // Assign Youth Academy (`isYouthProspect === true`)
  youthPlayers.forEach((p) => {
    const curated = curatedMap.get(p.id);
    if (curated) {
      const ovr = curated.overall;
      const pot =
        curated.potential ??
        computePotential(ovr, p.age, club, leagueProfile, p.id, true);
      results.set(p.id, { overall: ovr, potential: Math.max(ovr, pot), role: 'curated', squadTier: 'youth' });
      return;
    }

    const youthBonus = clampFloat(((club.youthStrength ?? club.reputation) - 75) * 0.14, -2.0, 2.5);
    const ageOffset = p.age <= 16 ? -2.2 : p.age === 17 ? -1.4 : p.age === 18 ? -0.4 : 0.6;
    const jitter = hashBell(`youth:${p.id}`) * 2.4;
    const rawOvr = clubStarterCenter - 11.2 + youthBonus + ageOffset + jitter;
    const youthMin = Math.max(46, leagueProfile.minFloor - 8);
    const youthMax = Math.min(75, Math.round(clubStarterCenter - 6.0));
    const overall = clamp(rawOvr, youthMin, Math.max(youthMin, youthMax));
    const potential = computePotential(overall, p.age, club, leagueProfile, p.id, true);
    results.set(p.id, { overall, potential, role: 'calibrated', squadTier: 'youth' });
  });

  return results;
}

function calibrateFreeAgent(player, curated) {
  if (curated) {
    const ovr = curated.overall;
    const pot =
      curated.potential ??
      computePotential(ovr, player.age, null, DEFAULT_LEAGUE_PROFILE, player.id, Boolean(player.isYouthProspect));
    return { overall: ovr, potential: Math.max(ovr, pot), role: 'curated', squadTier: 'free_agent' };
  }

  // Spread realistic free agents across 61-75 (mix of experienced pros and rotation players)
  const base = 67.5 + hashBell(`fa:${player.id}`) * 6.5 + ageOverallAdjustment(player.age, player.position) * 0.5;
  const overall = clamp(base, 58, 76);
  const potential = computePotential(
    overall,
    player.age,
    { reputation: 72, youthStrength: 72 },
    DEFAULT_LEAGUE_PROFILE,
    player.id,
    Boolean(player.isYouthProspect)
  );
  return { overall, potential, role: 'calibrated', squadTier: 'free_agent' };
}

// ---------------------------------------------------------------------------
// Pack calibration runner
// ---------------------------------------------------------------------------

function calibratePack(pack, curatedIndex, clubRepOverrides = null) {
  const clubById = new Map();
  for (const club of pack.clubs ?? []) {
    const effectiveClub =
      clubRepOverrides && clubRepOverrides.has(normalizeText(club.name))
        ? { ...club, reputation: clubRepOverrides.get(normalizeText(club.name)) }
        : club;
    clubById.set(club.id, effectiveClub);
  }

  // Count duplicate names to prevent unsafe name-only curated matches
  const nameCounts = new Map();
  for (const p of pack.players ?? []) {
    const n = normalizeText(p.name);
    nameCounts.set(n, (nameCounts.get(n) ?? 0) + 1);
  }

  // Resolve curated entries
  const curatedMap = new Map();
  for (const p of pack.players ?? []) {
    const club = p.clubId ? clubById.get(p.clubId) : null;
    const match = findCuratedForPlayer(p, club, curatedIndex, nameCounts);
    if (match) curatedMap.set(p.id, match);
  }

  // Group players by clubId
  const playersByClub = new Map();
  const freeAgents = [];
  for (const p of pack.players ?? []) {
    if (!p.clubId) {
      freeAgents.push(p);
    } else {
      if (!playersByClub.has(p.clubId)) playersByClub.set(p.clubId, []);
      playersByClub.get(p.clubId).push(p);
    }
  }

  const assignments = new Map();
  for (const [clubId, squad] of playersByClub.entries()) {
    const club = clubById.get(clubId);
    if (!club) continue;
    const leagueProfile = getLeagueProfile(club.competitionId ?? club.leagueId);
    const clubResults = calibrateClubSquad(club, squad, leagueProfile, curatedMap);
    for (const [pid, res] of clubResults.entries()) {
      assignments.set(pid, res);
    }
  }

  for (const fa of freeAgents) {
    assignments.set(fa.id, calibrateFreeAgent(fa, curatedMap.get(fa.id)));
  }

  // Apply to pack players
  let attrsAdjusted = 0;
  let econAdjusted = 0;
  let provAdjusted = 0;

  for (const p of pack.players ?? []) {
    const res = assignments.get(p.id);
    if (!res) continue;

    p.overall = res.overall;
    p.potential = res.potential;

    if (p.attributes && typeof p.attributes === 'object') {
      p.attributes = shiftAttributesToTarget(p.position, p.attributes, res.overall);
      attrsAdjusted++;
    }
    if (typeof p.marketValue === 'number' || typeof p.weeklyWage === 'number') {
      const mv = computeRealisticMarketValue({
        overall: res.overall,
        age: p.age,
        potential: res.potential,
        isYouth: Boolean(p.isYouthProspect),
      });
      const wage = computeRealisticWeeklyWage({
        overall: res.overall,
        age: p.age,
        marketValue: mv,
        isYouth: Boolean(p.isYouthProspect),
      });
      if (typeof p.marketValue === 'number') p.marketValue = mv;
      if (typeof p.weeklyWage === 'number') p.weeklyWage = wage;
      econAdjusted++;
    }
    if (p.ratingProvenance && typeof p.ratingProvenance === 'object') {
      p.ratingProvenance.finalRating = res.overall;
      provAdjusted++;
    }
  }

  return { assignments, curatedMatched: curatedMap.size, attrsAdjusted, econAdjusted, provAdjusted, clubById };
}

// ---------------------------------------------------------------------------
// Reporting
// ---------------------------------------------------------------------------

function summarizeNumbers(arr) {
  if (!arr.length) return { n: 0, min: 0, avg: 0, max: 0 };
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const v of arr) {
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  return { n: arr.length, min, avg: sum / arr.length, max };
}

function printReport(pack, meta, curatedIndex) {
  console.log(`\n======================================================================`);
  console.log(`PRANCHETA 2027 RATING CALIBRATION ${DRY_RUN ? '(DRY-RUN — NO FILES WRITTEN)' : '(APPLIED)'}`);
  console.log(`======================================================================`);
  console.log(`Pack: ${pack.id} | Clubs: ${pack.clubs.length} | Players: ${pack.players.length}`);
  if (curatedIndex.loadedFiles.length > 0) {
    console.log(
      `Curated files loaded: ${curatedIndex.loadedFiles.map((f) => `${f.file} (${f.count})`).join(', ')} | Matched: ${meta.curatedMatched}`
    );
  } else {
    console.log(`Curated files loaded: none (scripts/curated-ratings-*.json not present yet)`);
  }
  console.log(
    `Pre-seeded sync: attributes=${meta.attrsAdjusted}, economics=${meta.econAdjusted}, provenance=${meta.provAdjusted}`
  );

  // Per-league stats
  const byLeague = new Map();
  for (const p of pack.players) {
    const club = p.clubId ? meta.clubById.get(p.clubId) : null;
    const compId = club ? (club.competitionId ?? club.leagueId ?? 'unknown') : '__free_agents__';
    if (!byLeague.has(compId)) {
      byLeague.set(compId, { all: [], starters: [], reserves: [], youth: [], pots: [] });
    }
    const bucket = byLeague.get(compId);
    const assign = meta.assignments.get(p.id);
    bucket.all.push(p.overall);
    bucket.pots.push(p.potential ?? p.overall);
    if (assign?.squadTier === 'starter') bucket.starters.push(p.overall);
    else if (assign?.squadTier === 'reserve') bucket.reserves.push(p.overall);
    else if (assign?.squadTier === 'youth') bucket.youth.push(p.overall);
  }

  console.log(`\n--- DISTRIBUICAO POR LIGA (OVR / Titulares / Reservas / Base / POT) ---`);
  const order = [
    ...Object.keys(LEAGUE_PROFILES),
    '__free_agents__',
  ];
  for (const compId of order) {
    const b = byLeague.get(compId);
    if (!b) continue;
    const label = compId === '__free_agents__' ? 'Free Agents' : getLeagueProfile(compId).label;
    const all = summarizeNumbers(b.all);
    const st = summarizeNumbers(b.starters);
    const rs = summarizeNumbers(b.reserves);
    const yt = summarizeNumbers(b.youth);
    const pt = summarizeNumbers(b.pots);
    const pad = (s, w) => String(s).padEnd(w);
    const fmt = (s) => (s.n ? `${s.avg.toFixed(1)} (${s.min}-${s.max})` : '-');
    console.log(
      `${pad(label, 22)} n=${pad(all.n, 4)} | All=${pad(fmt(all), 14)} | Tit=${pad(fmt(st), 14)} | Res=${pad(fmt(rs), 14)} | Base=${pad(fmt(yt), 14)} | POT=${fmt(pt)}`
    );
  }

  // Sample flagship clubs across tiers
  const sampleClubIds = [
    'real-real-madrid',
    'real-man-city',
    'real-arsenal',
    'real-flamengo',
    'real-palmeiras',
    'real-saopaulo',
    'real-mirassol',
    'real-goias',
    'real-ponte-preta',
    'real-csa',
    'real-river-plate',
  ];
  console.log(`\n--- AMOSTRA DE CLUBES (Spread interno: Titulares vs Reservas vs Base) ---`);
  for (const cid of sampleClubIds) {
    const club = meta.clubById.get(cid);
    if (!club) continue;
    const squad = pack.players.filter((p) => p.clubId === cid);
    const st = summarizeNumbers(squad.filter((p) => meta.assignments.get(p.id)?.squadTier === 'starter').map((p) => p.overall));
    const rs = summarizeNumbers(squad.filter((p) => meta.assignments.get(p.id)?.squadTier === 'reserve').map((p) => p.overall));
    const yt = summarizeNumbers(squad.filter((p) => meta.assignments.get(p.id)?.squadTier === 'youth').map((p) => p.overall));
    const topP = [...squad].sort((a, b) => b.overall - a.overall)[0];
    const spread = st.max - (rs.n ? rs.min : st.min);
    console.log(
      `${club.shortName.padEnd(4)} rep=${String(club.reputation).padEnd(2)} | Tit=${st.avg.toFixed(1)}(${st.min}-${st.max}) | Res=${rs.avg.toFixed(1)}(${rs.min}-${rs.max}) | Base=${yt.n ? `${yt.avg.toFixed(1)}(${yt.min}-${yt.max})` : '-'} | Spread=${spread} | Top=${topP?.name} (${topP?.overall}/${topP?.potential})`
    );
  }

  // Top 20 players globally
  const top20 = [...pack.players]
    .sort((a, b) => b.overall - a.overall || (b.potential ?? 0) - (a.potential ?? 0) || a.id.localeCompare(b.id))
    .slice(0, 20);
  console.log(`\n--- TOP 20 ATLETAS DO PACK ---`);
  top20.forEach((p, i) => {
    const club = p.clubId ? meta.clubById.get(p.clubId) : null;
    const tag = meta.assignments.get(p.id)?.role === 'curated' ? '[CURATED]' : '[MODEL]  ';
    console.log(
      `${String(i + 1).padStart(2)}. ${tag} ${p.name.padEnd(28)} ${p.position.padEnd(3)} age=${String(p.age).padEnd(2)} OVR=${p.overall} POT=${p.potential} (${club?.shortName ?? 'FA'})`
    );
  });

  if (VERBOSE) {
    console.log(`\n--- TOP 10 BRASILEIRAO SERIE A ---`);
    const brA = pack.players
      .filter((p) => meta.clubById.get(p.clubId)?.competitionId === 'real-br-serie-a-2027')
      .sort((a, b) => b.overall - a.overall || (b.potential ?? 0) - (a.potential ?? 0))
      .slice(0, 10);
    brA.forEach((p, i) => {
      const club = meta.clubById.get(p.clubId);
      console.log(
        `${String(i + 1).padStart(2)}. ${p.name.padEnd(28)} ${p.position.padEnd(3)} age=${String(p.age).padEnd(2)} OVR=${p.overall} POT=${p.potential} (${club?.shortName})`
      );
    });
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  if (!fs.existsSync(PRIMARY_PACK_PATH)) {
    console.error(`Primary pack not found: ${PRIMARY_PACK_PATH}`);
    process.exit(1);
  }

  const curatedIndex = loadCuratedIndex();
  const primaryPack = JSON.parse(fs.readFileSync(PRIMARY_PACK_PATH, 'utf8'));
  const primaryMeta = calibratePack(primaryPack, curatedIndex);
  printReport(primaryPack, primaryMeta, curatedIndex);

  if (DRY_RUN) {
    console.log(`\n[DRY-RUN] Concluido sem alterar nenhum arquivo.`);
    return;
  }

  fs.writeFileSync(PRIMARY_PACK_PATH, JSON.stringify(primaryPack) + '\n', 'utf8');
  console.log(`\n[OK] Gravado: ${PRIMARY_PACK_PATH}`);

  // Also update privateRealWorld2027.json if it exists and has compatible schema
  if (fs.existsSync(SECONDARY_PACK_PATH)) {
    try {
      const secondaryPack = JSON.parse(fs.readFileSync(SECONDARY_PACK_PATH, 'utf8'));
      if (Array.isArray(secondaryPack?.clubs) && Array.isArray(secondaryPack?.players)) {
        // Carry over accurate club reputations from primaryPack by normalized club name
        const clubRepMap = new Map();
        for (const c of primaryPack.clubs) {
          clubRepMap.set(normalizeText(c.name), c.reputation);
        }
        // Build lookup from primaryPack calibrated players by (name, clubName) for exact parity
        const primaryClubNameById = new Map(primaryPack.clubs.map((c) => [c.id, normalizeText(c.name)]));
        const primaryPlayerByKey = new Map();
        for (const p of primaryPack.players) {
          const cname = p.clubId ? primaryClubNameById.get(p.clubId) ?? '' : '';
          primaryPlayerByKey.set(`${normalizeText(p.name)}|${cname}`, p);
        }

        calibratePack(secondaryPack, curatedIndex, clubRepMap);

        // Sync exact OVR/POT from primaryPack where same player + same club exists
        const secClubNameById = new Map(secondaryPack.clubs.map((c) => [c.id, normalizeText(c.name)]));
        let synced = 0;
        for (const p of secondaryPack.players) {
          const cname = p.clubId ? secClubNameById.get(p.clubId) ?? '' : '';
          const match = primaryPlayerByKey.get(`${normalizeText(p.name)}|${cname}`);
          if (match) {
            p.overall = match.overall;
            p.potential = match.potential;
            synced++;
          }
        }
        fs.writeFileSync(SECONDARY_PACK_PATH, JSON.stringify(secondaryPack) + '\n', 'utf8');
        console.log(`[OK] Atualizado também: ${SECONDARY_PACK_PATH} (${synced}/${secondaryPack.players.length} sincronizados com _1)`);
      }
    } catch (err) {
      console.warn(`[WARN] Nao foi possivel atualizar ${SECONDARY_PACK_PATH}: ${err.message}`);
    }
  }
}

main();
