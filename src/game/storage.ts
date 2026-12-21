import type { SaveData } from '../types/game';

const STORAGE_KEY = 'pen_battle_3d_save_v1';

export const DEFAULT_SAVE: SaveData = {
  playerName: 'Hari Babu',
  hasConfirmedName: false,
  levelSystemVersion: 2,
  level: 1,
  xp: 450,
  xpToNext: 1000,
  coins: 12850,
  // Start with the sleek black Parker pen matching Image 1 hero desk composition
  selectedPen: 'parker',
  ownedPens: ['classic', 'rexin', 'parker'],
  penUpgrades: {},
  unlockedDragons: ['fire'],
  claimedEggLevels: [],
  availableEggs: 1,
  dailyClaimDate: null,
  trophies: [],
  settings: {
    soundEnabled: true,
    mode: 'cpu',
    difficulty: 'medium',
    cameraPreset: 'match',
    graphics: 'auto',
    showGuide: true,
  },
  stats: {
    totalShots: 0,
    totalHits: 0,
    knockoffs: 0,
    selfFalls: 0,
    matchesPlayed: 0,
    wins: 0,
    winStreak: 0,
    bestWinStreak: 0,
  },
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const inferredConfirmed =
      typeof parsed.hasConfirmedName === 'boolean'
        ? parsed.hasConfirmedName
        : Boolean(parsed.playerName && parsed.playerName.trim().length > 0 && parsed.playerName !== DEFAULT_SAVE.playerName);

    const isPreV2Save = (parsed.levelSystemVersion ?? 1) < 2;
    const rawLevel =
      typeof parsed.level === 'number' && Number.isFinite(parsed.level)
        ? Math.max(1, Math.floor(parsed.level))
        : 1;
    // One-time safe fix: change old buggy default starting level 12 -> 1 without touching other progress
    const safeLevel = isPreV2Save && rawLevel === 12 ? 1 : rawLevel;
    const safeXpToNext =
      typeof parsed.xpToNext === 'number' && Number.isFinite(parsed.xpToNext) && parsed.xpToNext > 0
        ? parsed.xpToNext
        : DEFAULT_SAVE.xpToNext;

    const loaded: SaveData = {
      ...DEFAULT_SAVE,
      ...parsed,
      levelSystemVersion: 2,
      level: safeLevel,
      xpToNext: safeXpToNext,
      hasConfirmedName: inferredConfirmed,
      settings: {
        ...DEFAULT_SAVE.settings,
        ...(parsed.settings ?? {}),
      },
      stats: {
        ...DEFAULT_SAVE.stats,
        ...(parsed.stats ?? {}),
      },
      ownedPens: Array.isArray(parsed.ownedPens) && parsed.ownedPens.length > 0
        ? parsed.ownedPens
        : [...DEFAULT_SAVE.ownedPens],
      penUpgrades:
        parsed.penUpgrades && typeof parsed.penUpgrades === 'object' && !Array.isArray(parsed.penUpgrades)
          ? parsed.penUpgrades
          : {},
      unlockedDragons: Array.isArray(parsed.unlockedDragons)
        ? parsed.unlockedDragons
        : [...DEFAULT_SAVE.unlockedDragons],
      claimedEggLevels: Array.isArray(parsed.claimedEggLevels)
        ? parsed.claimedEggLevels
        : [],
      trophies: Array.isArray(parsed.trophies) ? parsed.trophies : [],
    };
    if (isPreV2Save) {
      persistSaveData(loaded);
    }
    return loaded;
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function resetSaveData(): SaveData {
  const fresh = structuredClone(DEFAULT_SAVE);
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return fresh;
}
