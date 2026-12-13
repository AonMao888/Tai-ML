/**
 * Tiny localStorage layer for Shan Arena.
 *
 * Every read is defensive: a corrupt/old value should never stop the game from
 * booting. No account, login, or remote persistence is involved.
 */

const PREFIX = 'shanArena.v1.';

export const STORAGE_KEYS = {
  selectedHero: `${PREFIX}selectedHero`,
  selectedArena: `${PREFIX}selectedArena`,
  settings: `${PREFIX}settings`,
  matchStats: `${PREFIX}matchStats`,
};

export const DEFAULT_SETTINGS = {
  muted: false,
  cameraZoom: 1,
  cameraMode: 'tactical',
  showHints: true,
};

export const DEFAULT_MATCH_STATS = {
  matches: 0,
  wins: 0,
  losses: 0,
  totalKills: 0,
  totalDeaths: 0,
  totalAssists: 0,
  bestKills: 0,
  bestVictoryTime: 0,
  favoriteHero: null,
  history: [],
};

function hasStorage() {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    return false;
  }
}

function readJson(key, fallback) {
  if (!hasStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private-mode storage quotas should not break a match.
  }
}

export function loadSettings() {
  return readJson(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
}

export function saveSettings(settings) {
  writeJson(STORAGE_KEYS.settings, { ...DEFAULT_SETTINGS, ...settings });
}

export function loadSelectedHero() {
  if (!hasStorage()) return null;
  try {
    return window.localStorage.getItem(STORAGE_KEYS.selectedHero) || null;
  } catch {
    return null;
  }
}

export function saveSelectedHero(heroId) {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.selectedHero, heroId);
  } catch {
    // Ignore storage failures.
  }
}

export function loadSelectedArena() {
  if (!hasStorage()) return null;
  try {
    return window.localStorage.getItem(STORAGE_KEYS.selectedArena) || null;
  } catch {
    return null;
  }
}

export function saveSelectedArena(arenaId) {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.selectedArena, arenaId);
  } catch {
    // Ignore storage failures.
  }
}

export function loadMatchStats() {
  return readJson(STORAGE_KEYS.matchStats, DEFAULT_MATCH_STATS);
}

export function saveMatchStats(stats) {
  writeJson(STORAGE_KEYS.matchStats, stats);
}

export function deriveFavoriteHero(stats, heroPool = []) {
  const counts = {};
  (stats?.history || []).forEach((entry) => {
    if (!entry?.heroId) return;
    counts[entry.heroId] = (counts[entry.heroId] || 0) + (entry.victory ? 2 : 1);
  });
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (ranked.length) return ranked[0][0];
  return heroPool[0]?.id || null;
}

export function recordMatchResult(result) {
  const current = loadMatchStats();
  const victory = Boolean(result.victory);
  const next = {
    ...current,
    matches: current.matches + 1,
    wins: current.wins + (victory ? 1 : 0),
    losses: current.losses + (victory ? 0 : 1),
    totalKills: current.totalKills + (result.kills || 0),
    totalDeaths: current.totalDeaths + (result.deaths || 0),
    totalAssists: current.totalAssists + (result.assists || 0),
    bestKills: Math.max(current.bestKills || 0, result.kills || 0),
    history: [
      {
        heroId: result.heroId,
        victory,
        kills: result.kills || 0,
        deaths: result.deaths || 0,
        assists: result.assists || 0,
        duration: result.duration || 0,
        date: Date.now(),
      },
      ...(current.history || []),
    ].slice(0, 20),
  };
  if (
    victory &&
    result.duration > 0 &&
    (!current.bestVictoryTime || result.duration < current.bestVictoryTime)
  ) {
    next.bestVictoryTime = result.duration;
  }
  next.favoriteHero = deriveFavoriteHero(next);
  saveMatchStats(next);
  return next;
}

/**
 * Clears match history and selected-hero preference. Audio/camera settings are
 * intentionally preserved unless resetAll is true.
 */
export function resetArenaProgress(resetAll = false) {
  if (!hasStorage()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEYS.matchStats);
    window.localStorage.removeItem(STORAGE_KEYS.selectedHero);
    if (resetAll) window.localStorage.removeItem(STORAGE_KEYS.settings);
  } catch {
    // Ignore storage failures.
  }
}
