import { type Difficulty, type Ship, isCompleteFleet } from '../engine';

/** Preferences and stats in localStorage. Every access is guarded, so the game works without it. */

export interface Prefs {
  difficulty: Difficulty;
  muted: boolean;
  lastFleet: Ship[] | null;
}

export type Stats = Record<Difficulty, { wins: number; losses: number }>;

const PREFS_KEY = 'battleship.prefs';
const STATS_KEY = 'battleship.stats';

function read<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: the preference lasts for this page only.
  }
}

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export function loadPrefs(): Prefs {
  const p = read<Partial<Prefs>>(PREFS_KEY) ?? {};
  const difficulty = DIFFICULTIES.includes(p.difficulty as Difficulty) ? (p.difficulty as Difficulty) : 'normal';
  let lastFleet: Ship[] | null = null;
  try {
    if (Array.isArray(p.lastFleet) && isCompleteFleet(p.lastFleet)) lastFleet = p.lastFleet;
  } catch {
    lastFleet = null;
  }
  return { difficulty, muted: p.muted === true, lastFleet };
}

export function savePrefs(prefs: Prefs): void {
  write(PREFS_KEY, prefs);
}

export function loadStats(): Stats {
  const s = read<Partial<Stats>>(STATS_KEY) ?? {};
  const out = {} as Stats;
  for (const d of DIFFICULTIES) {
    const e = s[d];
    out[d] = { wins: Number(e?.wins) || 0, losses: Number(e?.losses) || 0 };
  }
  return out;
}

export function recordResult(difficulty: Difficulty, won: boolean): Stats {
  const stats = loadStats();
  if (won) stats[difficulty].wins++;
  else stats[difficulty].losses++;
  write(STATS_KEY, stats);
  return stats;
}
