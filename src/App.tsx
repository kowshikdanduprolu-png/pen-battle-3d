import { useCallback, useEffect, useRef, useState } from 'react';
import { CinematicIntro, type IntroProgress } from './components/CinematicIntro';
import { HudOverlay } from './components/HudOverlay';
import { LoginScreen } from './components/LoginScreen';
import { GameModals } from './components/Modals';
import { VictoryModal } from './components/VictoryModal';
import {
  getEffectivePenStats,
  getPenSpec,
  getPenUpgradeLevels,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
} from './data/pens';
import { soundEngine } from './game/audio';
import { PenBattleEngine } from './game/gameEngine';
import type { CharacterLoadStatus } from './game/studentBuilder';
import { loadSaveData, persistSaveData, resetSaveData } from './game/storage';
import type {
  ActiveModal,
  CameraPreset,
  LiveGameState,
  PenId,
  PenStatKey,
  SaveData,
  TrophyId,
  VictorySummary,
} from './types/game';

const INITIAL_LIVE: LiveGameState = {
  turn: 'player',
  playerScore: 10,
  opponentScore: 0,
  isSimulating: false,
  isAiming: false,
  isSlowMoReplay: false,
  aimPower: 0.56,
  aimScreenX: 0,
  aimScreenY: 0,
  scorePopup: null,
  toastMessage: null,
  matchBanner: null,
  hasInteracted: false,
};

const TROPHY_THRESHOLDS: Array<{ id: TrophyId; wins: number }> = [
  { id: 'bronze', wins: 1 },
  { id: 'silver', wins: 3 },
  { id: 'gold', wins: 5 },
  { id: 'diamond', wins: 10 },
];

function getStreakBonus(streak: number): number {
  if (streak === 10) return 600;
  if (streak === 5) return 250;
  if (streak === 3) return 100;
  return 0;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PenBattleEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [live, setLive] = useState<LiveGameState>(INITIAL_LIVE);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [showIntro, setShowIntro] = useState(true);
  const [introMuted, setIntroMuted] = useState(() => !loadSaveData().settings.soundEnabled);
  const [introState, setIntroState] = useState<IntroProgress>({
    phase: 0,
    progress: 0,
    finished: false,
  });
  const [isEntered, setIsEntered] = useState(false);
  const [victory, setVictory] = useState<VictorySummary | null>(null);
  const [charStatus, setCharStatus] = useState<CharacterLoadStatus>({
    loading: true,
    progress: 0,
    playerLoaded: false,
    opponentLoaded: false,
    error: null,
  });
  const rewardedBattleIdsRef = useRef<Set<number>>(new Set());
  const saveRef = useRef<SaveData>(save);

  // Persist save state cleanly on changes and keep ref current
  useEffect(() => {
    saveRef.current = save;
    persistSaveData(save);
  }, [save]);

  // Mount Three.js scene exactly once in dedicated container ref
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSave = loadSaveData();
    const initialPenSpec = getPenSpec(initialSave.selectedPen);
    const initialPenStats = getEffectivePenStats(
      initialPenSpec,
      getPenUpgradeLevels(initialSave.penUpgrades, initialSave.selectedPen)
    );
    const engine = new PenBattleEngine(
      mount,
      {
        playerPen: initialSave.selectedPen,
        playerStats: initialPenStats,
        mode: initialSave.settings.mode,
        difficulty: initialSave.settings.difficulty,
        cameraPreset: initialSave.settings.cameraPreset,
        graphics: initialSave.settings.graphics,
        showGuide: initialSave.settings.showGuide,
        soundEnabled: initialSave.settings.soundEnabled,
      },
      {
        onLiveState: (next) => {
          setLive(next);
        },
        onScoreAwarded: (who, _pts, xpGain, coinGain) => {
          if (who !== 'player') return;
          setSave((prev) => {
            let xp = prev.xp + xpGain;
            let level = prev.level;
            let coins = prev.coins + coinGain;
            let availableEggs = prev.availableEggs;
            const claimedEggLevels = [...prev.claimedEggLevels];

            const xpRequired = prev.xpToNext > 0 ? prev.xpToNext : 1000;
            while (xp >= xpRequired) {
              xp -= xpRequired;
              level += 1;
              coins += 200;
              if (level % 10 === 0 && !claimedEggLevels.includes(level)) {
                claimedEggLevels.push(level);
                availableEggs += 1;
              }
            }
            return {
              ...prev,
              level,
              xp,
              coins,
              availableEggs,
              claimedEggLevels,
            };
          });
        },
        onStatEvent: (event) => {
          setSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              totalShots: prev.stats.totalShots + (event === 'shot' ? 1 : 0),
              totalHits: prev.stats.totalHits + (event === 'hit' ? 1 : 0),
              knockoffs: prev.stats.knockoffs + (event === 'knockoff' ? 1 : 0),
              selfFalls: prev.stats.selfFalls + (event === 'selfFall' ? 1 : 0),
            },
          }));
        },
        onIntroProgress: (snap) => {
          setIntroState(snap);
        },
        onCharactersStatus: (status) => {
          setCharStatus(status);
        },
        onMatchComplete: (battleId, winner, playerScore, opponentScore) => {
          // Guard strictly so rewards can only be granted once per completed battle
          if (rewardedBattleIdsRef.current.has(battleId)) return;
          rewardedBattleIdsRef.current.add(battleId);

          const prev = saveRef.current;
          if (winner === 'player') {
            const newWins = prev.stats.wins + 1;
            const newStreak = prev.stats.winStreak + 1;
            const bestWinStreak = Math.max(prev.stats.bestWinStreak, newStreak);
            const baseCoins = 50;
            const streakBonus = getStreakBonus(newStreak);
            const newlyUnlockedTrophies: TrophyId[] = [];
            const nextTrophies = [...prev.trophies];
            for (const t of TROPHY_THRESHOLDS) {
              if (newWins >= t.wins && !nextTrophies.includes(t.id)) {
                nextTrophies.push(t.id);
                newlyUnlockedTrophies.push(t.id);
              }
            }
            const isChampionCelebration = newWins % 10 === 0;
            soundEngine.playVictoryFanfare(isChampionCelebration);

            setSave((current) => ({
              ...current,
              coins: current.coins + baseCoins + streakBonus,
              trophies: nextTrophies,
              stats: {
                ...current.stats,
                matchesPlayed: current.stats.matchesPlayed + 1,
                wins: newWins,
                winStreak: newStreak,
                bestWinStreak,
              },
            }));

            setVictory({
              battleId,
              winner: 'player',
              playerScore,
              opponentScore,
              coinsEarned: baseCoins,
              streakBonus,
              winStreak: newStreak,
              totalWins: newWins,
              newlyUnlockedTrophies,
              isChampionCelebration,
            });
          } else {
            soundEngine.playDefeatTone();
            setSave((current) => ({
              ...current,
              stats: {
                ...current.stats,
                matchesPlayed: current.stats.matchesPlayed + 1,
                winStreak: 0,
              },
            }));

            setVictory({
              battleId,
              winner: 'opponent',
              playerScore,
              opponentScore,
              coinsEarned: 0,
              streakBonus: 0,
              winStreak: 0,
              totalWins: prev.stats.wins,
              newlyUnlockedTrophies: [],
              isChampionCelebration: false,
            });
          }
        },
      }
    );

    engineRef.current = engine;
    soundEngine.setMusicMuted(!initialSave.settings.soundEnabled);
    if (initialSave.settings.soundEnabled) {
      soundEngine.startIntroMusic();
    }
    return () => {
      soundEngine.stopIntroMusic();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Pause engine physics whenever intro, login screen, victory screen, or any modal is open
  useEffect(() => {
    engineRef.current?.setPaused(showIntro || !isEntered || activeModal !== null || victory !== null);
  }, [showIntro, isEntered, activeModal, victory]);

  const handleToggleIntroMute = useCallback(() => {
    setIntroMuted((prev) => {
      const next = !prev;
      soundEngine.unlock();
      soundEngine.setMusicMuted(next);
      if (!next) {
        soundEngine.setEnabled(true);
        soundEngine.startIntroMusic();
      }
      return next;
    });
  }, []);

  const handleIntroUserInteract = useCallback(() => {
    if (!introMuted) {
      soundEngine.unlock();
      soundEngine.startIntroMusic();
    }
  }, [introMuted]);

  const handleFinishIntro = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    soundEngine.stopIntroMusic();
    engineRef.current?.endIntro();
    setShowIntro(false);
  }, []);

  const handleLoginContinue = useCallback((name: string) => {
    soundEngine.unlock();
    soundEngine.playClick();
    soundEngine.stopIntroMusic();
    setSave((prev) => {
      const next = {
        ...prev,
        playerName: name,
        hasConfirmedName: true,
      };
      engineRef.current?.setShowcaseMode(false, next.settings.cameraPreset);
      return next;
    });
    setIsEntered(true);
  }, []);

  const handleOpenChangeName = useCallback(() => {
    soundEngine.playClick();
    setActiveModal(null);
    setIsEntered(false);
    engineRef.current?.setShowcaseMode(true);
  }, []);

  const handleOpenModal = useCallback((modal: ActiveModal) => {
    soundEngine.playClick();
    setActiveModal(modal);
  }, []);

  const handleCloseModal = useCallback(() => {
    soundEngine.playClick();
    setActiveModal(null);
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    soundEngine.playClick();
    setSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, cameraPreset: preset },
    }));
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<SaveData['settings']>) => {
    soundEngine.playClick();
    setSave((prev) => {
      const nextSettings = { ...prev.settings, ...partial };
      engineRef.current?.updateSettings({
        mode: nextSettings.mode,
        difficulty: nextSettings.difficulty,
        soundEnabled: nextSettings.soundEnabled,
        showGuide: nextSettings.showGuide,
      });
      return { ...prev, settings: nextSettings };
    });
  }, []);

  const handleUpdateName = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    soundEngine.playClick();
    setSave((prev) => ({
      ...prev,
      playerName: trimmed,
      hasConfirmedName: true,
    }));
  }, []);

  const handleBuyPen = useCallback((penId: PenId) => {
    const spec = getPenSpec(penId);
    const prev = saveRef.current;
    if (prev.ownedPens.includes(penId) || prev.coins < spec.price) return;
    soundEngine.playCoin();
    const stats = getEffectivePenStats(spec, getPenUpgradeLevels(prev.penUpgrades, penId));
    engineRef.current?.setPlayerPen(penId, stats);
    setSave((current) => {
      if (current.ownedPens.includes(penId) || current.coins < spec.price) return current;
      return {
        ...current,
        coins: current.coins - spec.price,
        ownedPens: [...current.ownedPens, penId],
        selectedPen: penId,
      };
    });
  }, []);

  const handleSelectPen = useCallback((penId: PenId) => {
    const prev = saveRef.current;
    if (!prev.ownedPens.includes(penId)) return;
    soundEngine.playClick();
    const spec = getPenSpec(penId);
    const stats = getEffectivePenStats(spec, getPenUpgradeLevels(prev.penUpgrades, penId));
    engineRef.current?.setPlayerPen(penId, stats);
    setSave((current) => ({ ...current, selectedPen: penId }));
  }, []);

  const handleUpgradePenStat = useCallback((penId: PenId, stat: PenStatKey) => {
    const prev = saveRef.current;
    if (!prev.ownedPens.includes(penId)) return;
    const spec = getPenSpec(penId);
    const curUpgrades = getPenUpgradeLevels(prev.penUpgrades, penId);
    const curLv = curUpgrades[stat];
    if (curLv >= MAX_UPGRADE_LEVEL) return;
    const cost = getUpgradeCost(spec, stat, curLv);
    if (prev.coins < cost) return;

    const nextUpgrades = { ...curUpgrades, [stat]: curLv + 1 };
    soundEngine.playScore();

    if (prev.selectedPen === penId) {
      engineRef.current?.setPlayerPenStats(getEffectivePenStats(spec, nextUpgrades));
    }

    setSave((current) => {
      const liveUp = getPenUpgradeLevels(current.penUpgrades, penId);
      const liveLv = liveUp[stat];
      if (!current.ownedPens.includes(penId) || liveLv >= MAX_UPGRADE_LEVEL) return current;
      const liveCost = getUpgradeCost(spec, stat, liveLv);
      if (current.coins < liveCost) return current;
      return {
        ...current,
        coins: current.coins - liveCost,
        penUpgrades: {
          ...current.penUpgrades,
          [penId]: {
            ...liveUp,
            [stat]: liveLv + 1,
          },
        },
      };
    });
  }, []);

  const handleClaimDailyCoins = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    setSave((prev) => {
      if (prev.dailyClaimDate === today) return prev;
      soundEngine.playCoin();
      return { ...prev, coins: prev.coins + 250, dailyClaimDate: today };
    });
  }, []);

  const handleClaimBonusCoins = useCallback((amount: number) => {
    soundEngine.playCoin();
    setSave((prev) => ({ ...prev, coins: prev.coins + amount }));
  }, []);

  const handleVictoryContinue = useCallback(() => {
    soundEngine.playClick();
    setVictory(null);
    engineRef.current?.resetMatch();
  }, []);

  const handleResetAllSave = useCallback(() => {
    soundEngine.playClick();
    const fresh = resetSaveData();
    rewardedBattleIdsRef.current.clear();
    setVictory(null);
    setSave(fresh);
    const freshSpec = getPenSpec(fresh.selectedPen);
    engineRef.current?.setPlayerPen(fresh.selectedPen, freshSpec.baseStats);
    engineRef.current?.setPlayerPenStats(freshSpec.baseStats);
    engineRef.current?.updateSettings({
      mode: fresh.settings.mode,
      difficulty: fresh.settings.difficulty,
      soundEnabled: fresh.settings.soundEnabled,
      showGuide: fresh.settings.showGuide,
    });
    engineRef.current?.resetMatch();
    engineRef.current?.setShowcaseMode(true);
    setActiveModal(null);
    setIsEntered(false);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#1e1610]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Pen Battle 3D Classroom Viewport"
      />

      {/* Clear non-blocking GLB character loading / error status */}
      {charStatus.loading && (
        <div
          className="pointer-events-none fixed left-1/2 top-3 z-40 -translate-x-1/2 rounded-full border border-amber-300/60 bg-[rgba(15,20,32,0.9)] px-4 py-1.5 text-xs font-semibold tracking-wide text-amber-100 shadow-lg"
          role="status"
          aria-live="polite"
        >
          Loading 3D characters… {charStatus.progress}%
        </div>
      )}
      {charStatus.error && (
        <div
          className="fixed left-1/2 top-3 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-xl border border-red-400/80 bg-[rgba(45,10,14,0.95)] px-4 py-2 text-xs text-red-100 shadow-xl"
          role="alert"
        >
          <span className="truncate">{charStatus.error}</span>
          <button
            onClick={() => engineRef.current?.retryCharacterLoad()}
            className="shrink-0 rounded-md bg-red-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-400 active:scale-95"
          >
            Retry
          </button>
        </div>
      )}

      {/* Full-screen Animated 3D Cinematic Intro */}
      {showIntro && (
        <CinematicIntro
          intro={introState}
          muted={introMuted}
          onToggleMute={handleToggleIntroMute}
          onSkip={handleFinishIntro}
          onStartGame={handleFinishIntro}
          onUserInteract={handleIntroUserInteract}
        />
      )}

      {/* 3D-style Player Login Screen over live animated classroom */}
      {!showIntro && !isEntered && (
        <LoginScreen
          initialName={save.playerName}
          isReturning={Boolean(save.hasConfirmedName)}
          onContinue={handleLoginContinue}
        />
      )}

      {/* Exact Image 1 HUD Overlay (shown once player presses Continue) */}
      {!showIntro && isEntered && (
        <HudOverlay
          save={save}
          live={live}
          onOpenModal={handleOpenModal}
        />
      )}

      {/* Victory & Rewards Celebration Screen */}
      {victory && (
        <VictoryModal
          summary={victory}
          playerName={save.playerName}
          mode={save.settings.mode}
          onContinue={handleVictoryContinue}
        />
      )}

      {/* Working Modals for Every HUD Control */}
      <GameModals
        active={activeModal}
        save={save}
        onClose={handleCloseModal}
        onResetPens={() => engineRef.current?.resetPens()}
        onResetMatch={() => {
          setVictory(null);
          engineRef.current?.resetMatch();
        }}
        onSelectCamera={handleSelectCamera}
        onUpdateSettings={handleUpdateSettings}
        onUpdateName={handleUpdateName}
        onOpenChangeName={handleOpenChangeName}
        onBuyPen={handleBuyPen}
        onSelectPen={handleSelectPen}
        onUpgradePenStat={handleUpgradePenStat}
        onClaimDailyCoins={handleClaimDailyCoins}
        onClaimBonusCoins={handleClaimBonusCoins}
        onResetAllSave={handleResetAllSave}
      />
    </main>
  );
}
