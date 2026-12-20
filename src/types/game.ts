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
  | 'royal';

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
    | 'royal';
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
