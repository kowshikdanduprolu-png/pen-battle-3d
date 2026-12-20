import { Pause, Plus, Settings } from 'lucide-react';
import type { ActiveModal, LiveGameState, SaveData } from '../types/game';
import {
  BlueDragonIcon,
  CoinIcon,
  CrownIcon,
  DragBackIcon,
  DragonEggIcon,
  FireDragonIcon,
  GiftIcon,
  PenBattleLogo,
  ShopAwningIcon,
  StudentAvatar,
} from './GameIcons';

interface HudOverlayProps {
  save: SaveData;
  live: LiveGameState;
  onOpenModal: (modal: ActiveModal) => void;
}

export function HudOverlay({ save, live, onOpenModal }: HudOverlayProps) {
  const xpPct = Math.min(100, Math.round((save.xp / save.xpToNext) * 100));
  const turnLabel =
    live.turn === 'player'
      ? 'Your Turn'
      : save.settings.mode === 'local2p'
        ? 'Player 2 Turn'
        : "Opponent's Turn";

  const showPowerMeter =
    live.isAiming || (!live.hasInteracted && live.turn === 'player' && !live.isSimulating);
  const powerClamped = Math.max(0.05, Math.min(1, live.aimPower || 0.56));
  const meterLeft = Math.max(115, Math.min(window.innerWidth - 180, live.aimScreenX - 68 || window.innerWidth * 0.42));
  const meterTop = Math.max(120, Math.min(window.innerHeight - 210, live.aimScreenY - 96 || window.innerHeight * 0.48));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* ================================================================
          TOP BAR (Profile + Coins | PEN BATTLE 3D + Turn | Rewards/Eggs/Dragons/Settings)
          ================================================================ */}
      <div className="flex items-start justify-between gap-2">
        {/* Top Left: Profile Card + Coin Pill */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Player Profile & Level */}
          <button
            onClick={() => onOpenModal('profile')}
            className="flex items-center gap-2 rounded-xl border border-amber-300/60 bg-[rgba(18,24,38,0.88)] py-1 pl-1 pr-3 text-left shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
            aria-label="Open Profile"
          >
            <div className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 overflow-hidden rounded-full border-2 border-amber-400 shadow-inner">
              <StudentAvatar size={44} />
            </div>
            <div className="min-w-[88px] sm:min-w-[110px]">
              <div className="truncate text-xs sm:text-sm font-bold leading-tight text-white game-hud-text-shadow">
                {save.playerName}
              </div>
              <div className="text-[11px] font-semibold leading-tight text-amber-300">
                Lv. {save.level}
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <div className="h-2 w-16 sm:w-20 overflow-hidden rounded-full bg-slate-950/80 ring-1 ring-white/20">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-[width] duration-300"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="text-[10px] font-semibold tabular-nums text-white/90">
                  {save.xp}/{save.xpToNext}
                </span>
              </div>
            </div>
          </button>

          {/* Coins + Add Coins Button */}
          <div className="flex items-center gap-1.5 rounded-full border border-amber-400/70 bg-[rgba(18,24,38,0.9)] py-1 pl-1.5 pr-1 shadow-lg">
            <CoinIcon size={22} />
            <span className="px-1 text-sm sm:text-base font-extrabold tabular-nums text-white game-hud-text-shadow">
              {save.coins.toLocaleString()}
            </span>
            <button
              onClick={() => onOpenModal('coins')}
              className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full border border-emerald-200/80 bg-gradient-to-b from-emerald-400 to-emerald-600 text-white shadow transition-transform hover:scale-105 active:scale-95"
              aria-label="Add Coins"
            >
              <Plus className="h-4 w-4 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* Top Center: PEN BATTLE 3D Emblem + Your Turn Indicator */}
        <div className="hidden sm:flex flex-col items-center -mt-1">
          <PenBattleLogo className="w-[175px] md:w-[215px] h-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]" />
          <div
            className={`-mt-1 rounded-full border px-5 py-0.5 text-sm md:text-base font-bold tracking-wide text-white shadow-lg transition-colors ${
              live.turn === 'player'
                ? 'border-amber-300/80 bg-[rgba(17,24,39,0.9)]'
                : 'border-red-400/80 bg-[rgba(69,10,10,0.92)]'
            }`}
          >
            {turnLabel}
          </div>
        </div>

        {/* Top Right: Rewards, Dragon Egg, Dragons, Settings */}
        <div className="pointer-events-auto flex items-start gap-1.5 sm:gap-2">
          <button
            onClick={() => onOpenModal('rewards')}
            className="flex flex-col items-center rounded-xl border border-amber-200/35 bg-[rgba(18,24,38,0.82)] px-2 py-1 text-white shadow-md transition-transform hover:scale-105 active:scale-95 min-w-[46px]"
          >
            <GiftIcon size={28} />
            <span className="mt-0.5 text-[10px] font-bold leading-none whitespace-nowrap">
              Rewards
            </span>
          </button>

          <button
            onClick={() => onOpenModal('eggs')}
            className="flex flex-col items-center rounded-xl border border-purple-300/50 bg-[rgba(28,18,48,0.85)] px-2 py-1 text-white shadow-md transition-transform hover:scale-105 active:scale-95 min-w-[46px]"
          >
            <DragonEggIcon size={28} />
            <span className="mt-0.5 text-[10px] font-bold leading-none whitespace-nowrap tabular-nums">
              Egg ({save.availableEggs}/1)
            </span>
          </button>

          <button
            onClick={() => onOpenModal('dragons')}
            className="flex flex-col items-center rounded-xl border border-sky-300/40 bg-[rgba(18,24,38,0.82)] px-2 py-1 text-white shadow-md transition-transform hover:scale-105 active:scale-95 min-w-[46px]"
          >
            <BlueDragonIcon size={28} />
            <span className="mt-0.5 text-[10px] font-bold leading-none whitespace-nowrap">
              Dragons
            </span>
          </button>

          <button
            onClick={() => onOpenModal('settings')}
            className="flex flex-col items-center rounded-xl border border-slate-300/40 bg-[rgba(18,24,38,0.82)] px-2 py-1 text-white shadow-md transition-transform hover:scale-105 active:scale-95 min-w-[46px]"
          >
            <div className="flex h-[28px] w-[28px] items-center justify-center rounded-full bg-gradient-to-b from-slate-200 to-slate-400 text-slate-900">
              <Settings className="h-4.5 w-4.5 stroke-[2.4]" />
            </div>
            <span className="mt-0.5 text-[10px] font-bold leading-none whitespace-nowrap">
              Settings
            </span>
          </button>
        </div>
      </div>

      {/* Compact mobile-only turn banner */}
      <div className="sm:hidden flex justify-center -mt-2">
        <div
          className={`rounded-full border px-4 py-0.5 text-xs font-bold text-white shadow ${
            live.turn === 'player'
              ? 'border-amber-300/80 bg-[rgba(17,24,39,0.9)]'
              : 'border-red-400/80 bg-[rgba(69,10,10,0.92)]'
          }`}
        >
          {turnLabel}
        </div>
      </div>

      {/* ================================================================
          MIDDLE FLANKS (Scores + Left Shop/Dragons/Profile Stack)
          ================================================================ */}
      <div className="flex flex-1 items-start justify-between pt-2">
        {/* Left Edge: You Score + Pen Shop / Dragon Collection / My Profile */}
        <div className="flex flex-col items-start gap-2.5">
          {/* Blue "You" Score Box */}
          <div className="game-score-glow-blue min-w-[82px] sm:min-w-[96px] rounded-xl border border-sky-200/80 bg-gradient-to-b from-sky-500 to-blue-700 px-3 py-1.5 text-white">
            <div className="flex items-center gap-1 text-xs font-bold text-sky-100">
              <CrownIcon size={14} />
              <span>You</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold italic leading-none tabular-nums game-hud-text-shadow">
              {live.playerScore}
            </div>
          </div>

          {/* Left Shortcut Stack */}
          <div className="pointer-events-auto flex flex-col gap-2">
            <button
              onClick={() => onOpenModal('shop')}
              className="flex w-[64px] sm:w-[70px] flex-col items-center rounded-xl border border-amber-300/50 bg-[rgba(22,18,14,0.84)] p-1.5 text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
            >
              <ShopAwningIcon size={30} />
              <span className="mt-0.5 text-center text-[10px] font-bold leading-tight whitespace-nowrap">
                Pen Shop
              </span>
            </button>

            <button
              onClick={() => onOpenModal('dragons')}
              className="flex w-[64px] sm:w-[70px] flex-col items-center rounded-xl border border-amber-400/50 bg-[rgba(28,16,14,0.84)] p-1.5 text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
            >
              <FireDragonIcon size={30} />
              <span className="mt-0.5 text-center text-[9.5px] font-bold leading-tight">
                Dragon Collection
              </span>
            </button>

            <button
              onClick={() => onOpenModal('profile')}
              className="flex w-[64px] sm:w-[70px] flex-col items-center rounded-xl border border-sky-300/45 bg-[rgba(18,24,38,0.84)] p-1.5 text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
            >
              <div className="h-[30px] w-[30px] overflow-hidden rounded-lg border border-sky-200/70">
                <StudentAvatar size={30} />
              </div>
              <span className="mt-0.5 text-center text-[9.5px] font-bold leading-tight whitespace-nowrap">
                My Profile
              </span>
            </button>
          </div>
        </div>

        {/* Right Edge: Opponent Score Box */}
        <div className="game-score-glow-red min-w-[82px] sm:min-w-[98px] rounded-xl border border-red-200/80 bg-gradient-to-b from-red-500 to-red-800 px-3 py-1.5 text-right text-white">
          <div className="text-xs font-bold text-red-100">
            {save.settings.mode === 'local2p' ? 'Player 2' : 'Opponent'}
          </div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold italic leading-none tabular-nums game-hud-text-shadow">
            {live.opponentScore}
          </div>
        </div>
      </div>

      {/* ================================================================
          CENTER GAMEPLAY AIDS (Curved Power Meter + Score Popup + Toast)
          ================================================================ */}
      {showPowerMeter && (
        <div
          className="pointer-events-none fixed z-10 flex flex-col items-center transition-opacity duration-150"
          style={{ left: `${meterLeft}px`, top: `${meterTop}px` }}
        >
          <span className="mb-0.5 rounded-full border border-amber-300/80 bg-[rgba(22,16,12,0.88)] px-2.5 py-0.5 text-[11px] font-bold text-amber-300 shadow">
            Power
          </span>
          <svg width="56" height="118" viewBox="0 0 56 118" aria-label="Power Meter">
            <defs>
              <linearGradient id="powerArcGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22c55e" />
                <stop offset="50%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
            </defs>
            {/* Dark curved background track */}
            <path
              d="M42,8 Q8,59 42,110"
              fill="none"
              stroke="rgba(18,14,12,0.85)"
              strokeWidth="15"
              strokeLinecap="round"
            />
            {/* Active gradient arc fill (grows upward: red bottom -> yellow mid -> green top) */}
            <path
              d="M42,110 Q8,59 42,8"
              fill="none"
              stroke="url(#powerArcGrad)"
              strokeWidth="9.5"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - powerClamped * 100}
            />
          </svg>
        </div>
      )}

      {/* Floating "+10" Score Popup */}
      {live.scorePopup && (
        <div
          key={live.scorePopup.id}
          className="score-pop-enter pointer-events-none fixed z-20 font-display text-5xl font-extrabold italic tracking-wide"
          style={{
            left: `${live.scorePopup.x}px`,
            top: `${live.scorePopup.y}px`,
            color: live.scorePopup.color === 'red' ? '#f87171' : '#facc15',
            textShadow: '0 3px 0 #78350f, 0 0 18px rgba(250,204,21,0.75)',
          }}
        >
          {live.scorePopup.text}
        </div>
      )}

      {/* Crisp Status Toast (Knocked off / Turn lost / Equipped) */}
      {live.toastMessage && (
        <div
          key={live.toastMessage.id}
          className="toast-fade pointer-events-none fixed bottom-16 left-1/2 z-20 rounded-full border border-amber-300/60 bg-[rgba(18,24,38,0.92)] px-4 py-1 text-xs sm:text-sm font-bold text-white shadow-xl"
        >
          {live.toastMessage.text}
        </div>
      )}

      {/* Slow-Motion Winning Hit Replay Badge */}
      {live.isSlowMoReplay && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-20 -translate-x-1/2 rounded-full border border-yellow-300/80 bg-[rgba(22,14,10,0.92)] px-5 py-1.5 font-display text-sm sm:text-base font-black tracking-[0.18em] text-yellow-300 uppercase shadow-2xl">
          Slow-Mo Replay
        </div>
      )}

      {/* ================================================================
          BOTTOM BAR (Drag Back Hint | Level Progress Bar | Pause Button)
          ================================================================ */}
      <div className="flex items-end justify-between gap-2">
        {/* Bottom Left: Drag Back & Release Gesture Guide */}
        <div
          className={`flex items-center gap-2 transition-opacity duration-300 ${
            live.hasInteracted && !live.isAiming ? 'opacity-55' : 'opacity-100'
          }`}
        >
          <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-2 border-white/55 bg-[rgba(255,255,255,0.16)] shadow-lg">
            <DragBackIcon size={48} />
          </div>
          <div className="hidden xs:block sm:block rounded-lg border border-white/25 bg-[rgba(18,24,38,0.82)] px-2.5 py-1 text-[11px] sm:text-xs font-bold leading-tight text-white shadow">
            Drag Back
            <br />
            &amp; Release
          </div>
        </div>

        {/* Bottom Center: Level Progress Bar */}
        <div className="flex items-center gap-2.5 rounded-full border border-white/35 bg-[rgba(18,24,38,0.88)] px-4 py-1.5 shadow-xl">
          <span className="font-display text-sm sm:text-base font-extrabold tracking-wide text-amber-300 whitespace-nowrap">
            Level {save.level}
          </span>
          <div className="h-2.5 w-24 sm:w-40 overflow-hidden rounded-full bg-slate-950/90 ring-1 ring-white/20">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-[width] duration-300"
              style={{ width: `${xpPct}%` }}
            />
          </div>
          <span className="text-[11px] sm:text-xs font-bold tabular-nums text-white whitespace-nowrap">
            {save.xp} / {save.xpToNext}
          </span>
        </div>

        {/* Bottom Right: Circular Blue Pause Button */}
        <button
          onClick={() => onOpenModal('pause')}
          className="pointer-events-auto flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border-[3px] border-white bg-gradient-to-b from-sky-400 to-blue-700 text-white shadow-xl transition-transform hover:scale-105 active:scale-95"
          aria-label="Pause Game"
        >
          <Pause className="h-6 w-6 fill-white stroke-white" />
        </button>
      </div>
    </div>
  );
}
