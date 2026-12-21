export type PenId =
  | 'classic'
  | 'rexin'
  | 'pilot'
  | 'cello'
  | 'parker'
  | 'faber_castell'
  | 'cute'
  | 'superman'
  | 'spider'
  | 'lambo'
  | 'nike'
  | 'royal'
  | 'dragon_fire'
  | 'ice_storm'
  | 'golden_king'
  | 'galaxy'
  | 'thunder_bolt'
  | 'diamond'
  | 'shadow_ninja'
  | 'rainbow'
  | 'lamborghini'
  | 'ferrari'
  | 'superman_hero'
  | 'spider_hero'
  | 'samurai'
  | 'neon_laser'
  | 'royal_emperor'
  | 'aqua_wave'
  | 'toxic_green'
  | 'cyber_x'
  | 'phoenix'
  | 'ultimate_dragon';

export type PenRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythical';

export type PenStatKey = 'power' | 'speed' | 'accuracy' | 'stability';

export interface PenStats {
  power: number;
  speed: number;
  accuracy: number;
  stability: number;
}

export interface PenUpgradeLevels {
  power: number;
  speed: number;
  accuracy: number;
  stability: number;
}

export type PenAbilityType =
  | 'none'
  | 'fire'
  | 'ice'
  | 'golden_impact'
  | 'cosmic'
  | 'lightning'
  | 'crystal'
  | 'shadow'
  | 'rainbow'
  | 'racing'
  | 'speed_lines'
  | 'heroic'
  | 'web'
  | 'sword'
  | 'neon'
  | 'royal_gold'
  | 'water'
  | 'toxic'
  | 'cyber'
  | 'phoenix_flame'
  | 'ultimate_dragon';

export type DragonId =
  | 'fire'
  | 'ice'
  | 'golden'
  | 'shadow'
  | 'rainbow'
  | 'electric'
  | 'crystal'
  | 'royal';

export type GameMode = 'cpu' | 'local2p';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type TurnOwner = 'player' | 'opponent';
export type CameraPreset = 'match' | 'overview' | 'side';
export type GraphicsQuality = 'auto' | 'high' | 'performance';

export type ActiveModal =
  | null
  | 'pause'
  | 'settings'
  | 'profile'
  | 'shop'
  | 'rewards'
  | 'eggs'
  | 'dragons'
  | 'coins';

export interface PenSpec {
  id: PenId;
  name: string;
  price: number;
  tagline: string;
  rarity: PenRarity;
  baseStats: PenStats;
  ability: PenAbilityType;
  abilityName: string;
  abilityColor: string;
  trailSecondaryColor?: string;
  isExclusive?: boolean;
  bodyColor: string;
  capColor: string;
  gripColor: string;
  tipColor: string;
  clipColor: string;
  inkColor?: string;
  accentColor: string;
  transparentBody?: boolean;
  metalness: number;
  roughness: number;
  weight: number;
  topper?: 'bunny' | 'crown' | 'none';
  style:
    | 'classic'
    | 'rexin'
    | 'pilot'
    | 'cello'
    | 'parker'
    | 'faber_castell'
    | 'cute'
    | 'superman'
    | 'spider'
    | 'lambo'
    | 'nike'
    | 'royal'
    | 'dragon_fire'
    | 'ice_storm'
    | 'golden_king'
    | 'galaxy'
    | 'thunder_bolt'
    | 'diamond'
    | 'shadow_ninja'
    | 'rainbow'
    | 'lamborghini'
    | 'ferrari'
    | 'superman_hero'
    | 'spider_hero'
    | 'samurai'
    | 'neon_laser'
    | 'royal_emperor'
    | 'aqua_wave'
    | 'toxic_green'
    | 'cyber_x'
    | 'phoenix'
    | 'ultimate_dragon';
  badgeGradient: string;
}

export interface DragonSpec {
  id: DragonId;
  name: string;
  element: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  coinBonus: number;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
}

export interface GameSettings {
  soundEnabled: boolean;
  mode: GameMode;
  difficulty: Difficulty;
  cameraPreset: CameraPreset;
  graphics: GraphicsQuality;
  showGuide: boolean;
}

export type TrophyId = 'bronze' | 'silver' | 'gold' | 'diamond';

export interface PlayerStats {
  totalShots: number;
  totalHits: number;
  knockoffs: number;
  selfFalls: number;
  matchesPlayed: number;
  wins: number;
  winStreak: number;
  bestWinStreak: number;
}

export interface VictorySummary {
  battleId: number;
  winner: TurnOwner;
  playerScore: number;
  opponentScore: number;
  coinsEarned: number;
  streakBonus: number;
  winStreak: number;
  totalWins: number;
  newlyUnlockedTrophies: TrophyId[];
  isChampionCelebration: boolean;
}

export interface SaveData {
  playerName: string;
  hasConfirmedName?: boolean;
  levelSystemVersion?: number;
  level: number;
  xp: number;
  xpToNext: number;
  coins: number;
  selectedPen: PenId;
  ownedPens: PenId[];
  penUpgrades: Partial<Record<PenId, PenUpgradeLevels>>;
  unlockedDragons: DragonId[];
  claimedEggLevels: number[];
  availableEggs: number;
  dailyClaimDate: string | null;
  trophies: TrophyId[];
  settings: GameSettings;
  stats: PlayerStats;
}

export interface LiveGameState {
  turn: TurnOwner;
  playerScore: number;
  opponentScore: number;
  isSimulating: boolean;
  isAiming: boolean;
  isSlowMoReplay: boolean;
  aimPower: number; // 0..1
  aimScreenX: number; // px for power meter anchor
  aimScreenY: number;
  scorePopup: {
    id: number;
    text: string;
    x: number;
    y: number;
    color: 'gold' | 'red' | 'blue';
  } | null;
  toastMessage: { id: number; text: string } | null;
  matchBanner: string | null;
  hasInteracted: boolean;
}
