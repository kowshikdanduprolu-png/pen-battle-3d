import { Flame, Play, Trophy } from 'lucide-react';
import type { GameMode, TrophyId, VictorySummary } from '../types/game';
import { CoinIcon, CrownIcon } from './GameIcons';

interface VictoryModalProps {
  summary: VictorySummary;
  playerName: string;
  mode: GameMode;
  onContinue: () => void;
}

export const TROPHY_META: Record<
  TrophyId,
  { name: string; winsRequired: number; fill: string; rim: string; glow: string }
> = {
  bronze: {
    name: 'Bronze',
    winsRequired: 1,
    fill: '#cd7f32',
    rim: '#f5b786',
    glow: 'rgba(205,127,50,0.45)',
  },
  silver: {
    name: 'Silver',
    winsRequired: 3,
    fill: '#cbd5e1',
    rim: '#f8fafc',
    glow: 'rgba(203,213,225,0.45)',
  },
  gold: {
    name: 'Gold',
    winsRequired: 5,
    fill: '#facc15',
    rim: '#fef08a',
    glow: 'rgba(250,204,21,0.55)',
  },
  diamond: {
    name: 'Diamond',
    winsRequired: 10,
    fill: '#38bdf8',
    rim: '#e0f2fe',
    glow: 'rgba(56,189,248,0.6)',
  },
};

export function TrophyBadgeSvg({
  id,
  size = 44,
  locked = false,
}: {
  id: TrophyId;
  size?: number;
  locked?: boolean;
}) {
  const meta = TROPHY_META[id];
  const color = locked ? '#475569' : meta.fill;
  const rim = locked ? '#64748b' : meta.rim;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-label={`${meta.name} Trophy`}
      style={{
        filter: locked ? 'none' : `drop-shadow(0 3px 10px ${meta.glow})`,
      }}
    >
      {/* Handles */}
      <path
        d="M14 13 H8 C8 20 11 23 15 24"
        fill="none"
        stroke={rim}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M34 13 H40 C40 20 37 23 33 24"
        fill="none"
        stroke={rim}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Cup body */}
      <path
        d="M13 10 H35 V21 C35 28 30 32 24 32 C18 32 13 28 13 21 Z"
        fill={color}
        stroke={rim}
        strokeWidth="2"
      />
      {/* Stem & base */}
      <rect x="21" y="32" width="6" height="6" fill={color} stroke={rim} strokeWidth="1.5" />
      <rect x="15" y="38" width="18" height="5" rx="2" fill={color} stroke={rim} strokeWidth="1.8" />
      {/* Diamond sparkle or star */}
      {id === 'diamond' && !locked ? (
        <polygon points="24,14 29,20 24,26 19,20" fill="#e0f2fe" />
      ) : (
        <circle cx="24" cy="19.5" r="3.6" fill={rim} opacity={locked ? 0.5 : 0.9} />
      )}
    </svg>
  );
}

const CONFETTI = [
  { left: '8%', color: '#facc15', dur: '3.2s', delay: '0s', sway: '26px' },
  { left: '17%', color: '#38bdf8', dur: '3.8s', delay: '0.4s', sway: '-20px' },
  { left: '26%', color: '#fb923c', dur: '3.5s', delay: '0.9s', sway: '30px' },
  { left: '38%', color: '#fef08a', dur: '4.1s', delay: '0.2s', sway: '-24px' },
  { left: '50%', color: '#f59e0b', dur: '3.3s', delay: '1.1s', sway: '22px' },
  { left: '61%', color: '#4ade80', dur: '3.7s', delay: '0.6s', sway: '-28px' },
  { left: '72%', color: '#facc15', dur: '3.4s', delay: '1.3s', sway: '18px' },
  { left: '83%', color: '#60a5fa', dur: '3.9s', delay: '0.3s', sway: '-22px' },
  { left: '91%', color: '#fb7185', dur: '3.6s', delay: '0.8s', sway: '20px' },
];

export function VictoryModal({
  summary,
  playerName,
  mode,
  onContinue,
}: VictoryModalProps) {
  const playerWon = summary.winner === 'player';
  const totalReward = summary.coinsEarned + summary.streakBonus;
  const loserTitle = mode === 'local2p' ? 'PLAYER 2 WINS!' : 'OPPONENT WINS!';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-hidden bg-black/72 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={playerWon ? 'Victory Celebration' : 'Match Result'}
    >
      {/* Victory confetti / golden embers overlay */}
      {playerWon && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {CONFETTI.map((c, i) => (
            <span
              key={i}
              className="victory-confetti absolute top-0 rounded-sm"
              style={
                {
                  left: c.left,
                  width: summary.isChampionCelebration ? '9px' : '7px',
                  height: summary.isChampionCelebration ? '16px' : '12px',
                  backgroundColor: c.color,
                  boxShadow: `0 0 8px ${c.color}`,
                  '--dur': c.dur,
                  '--delay': c.delay,
                  '--sway-x': c.sway,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div
        className={`relative w-full max-w-md max-h-[90vh] overflow-y-auto modal-scroll rounded-3xl border-2 p-5 sm:p-6 text-center shadow-2xl ${
          playerWon
            ? summary.isChampionCelebration
              ? 'border-yellow-200 bg-gradient-to-b from-[#2b1f08] via-[#1b1620] to-[#0f1320]'
              : 'border-amber-300/80 bg-gradient-to-b from-[#231d14] via-[#161c2a] to-[#0f1420]'
            : 'border-red-400/60 bg-gradient-to-b from-[#261417] via-[#161923] to-[#0f1320]'
        }`}
      >
        {/* 10-Win Champion Banner */}
        {playerWon && summary.isChampionCelebration && (
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-yellow-200/80 bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 px-4 py-1 text-xs font-black tracking-[0.14em] text-slate-950 uppercase shadow-lg">
            <CrownIcon size={16} />
            <span>Champion Milestone · {summary.totalWins} Wins!</span>
          </div>
        )}

        {/* Headline */}
        <div className="flex flex-col items-center">
          <div
            className={`mb-2 flex h-16 w-16 items-center justify-center rounded-full border-2 shadow-xl ${
              playerWon
                ? 'border-yellow-200 bg-gradient-to-b from-amber-300 to-orange-600 text-slate-950'
                : 'border-red-300/70 bg-gradient-to-b from-red-500 to-red-800 text-white'
            }`}
          >
            <Trophy className="h-9 w-9" />
          </div>

          <h2
            className={`font-display text-4xl sm:text-5xl font-black italic tracking-wider ${
              playerWon ? 'text-yellow-300' : 'text-red-300'
            }`}
            style={{
              textShadow: playerWon
                ? '0 3px 0 #7c2d12, 0 0 24px rgba(250,204,21,0.55)'
                : '0 3px 0 #450a0a',
            }}
          >
            {playerWon ? 'YOU WIN!' : loserTitle}
          </h2>

          <p className="mt-1 text-base sm:text-lg font-extrabold text-white">
            {playerWon ? playerName : 'Better luck next battle!'}
          </p>

          <div className="mt-2 inline-flex items-center gap-3 rounded-full border border-white/15 bg-black/40 px-4 py-1 text-xs sm:text-sm font-bold tabular-nums">
            <span className="text-sky-300">
              {playerName}: {summary.playerScore}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-red-300">
              {mode === 'local2p' ? 'Player 2' : 'Opponent'}: {summary.opponentScore}
            </span>
          </div>
        </div>

        {/* Rewards & Win Streak Summary */}
        {playerWon ? (
          <div className="mt-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col items-center rounded-2xl border border-amber-300/40 bg-amber-950/35 p-3">
                <span className="text-[11px] font-bold text-amber-200">Battle Reward</span>
                <div className="mt-1 flex items-center gap-1.5 font-display text-2xl font-black tabular-nums text-yellow-300">
                  <CoinIcon size={20} />
                  <span>+{summary.coinsEarned}</span>
                </div>
              </div>
              <div className="flex flex-col items-center rounded-2xl border border-orange-300/40 bg-orange-950/35 p-3">
                <span className="text-[11px] font-bold text-orange-200">Win Streak</span>
                <div className="mt-1 flex items-center gap-1 font-display text-2xl font-black tabular-nums text-orange-300">
                  <Flame className="h-5 w-5 fill-orange-400 text-orange-200" />
                  <span>{summary.winStreak}</span>
                </div>
              </div>
            </div>

            {summary.streakBonus > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-yellow-300/60 bg-gradient-to-r from-amber-500/25 via-yellow-400/25 to-orange-500/25 px-4 py-2 text-xs sm:text-sm font-extrabold text-yellow-200">
                <span>{summary.winStreak}-Win Streak Bonus!</span>
                <span className="flex items-center gap-1 tabular-nums text-yellow-300">
                  <CoinIcon size={16} />+{summary.streakBonus}
                </span>
              </div>
            )}

            <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 px-3 py-1.5 text-xs font-bold text-emerald-200">
              Total Coins Earned: <span className="tabular-nums text-yellow-300">+{totalReward}</span>
            </div>

            {summary.newlyUnlockedTrophies.length > 0 && (
              <div className="rounded-2xl border border-sky-300/45 bg-slate-900/80 p-3">
                <div className="text-[11px] font-extrabold tracking-[0.14em] text-sky-300 uppercase">
                  New Trophy Unlocked!
                </div>
                <div className="mt-2 flex items-center justify-center gap-4">
                  {summary.newlyUnlockedTrophies.map((t) => (
                    <div key={t} className="flex flex-col items-center">
                      <TrophyBadgeSvg id={t} size={46} />
                      <span className="mt-1 text-xs font-extrabold text-white">
                        {TROPHY_META[t].name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-white/10 bg-slate-900/75 p-3.5 text-xs text-slate-300">
            Your win streak has reset. Line up a sharper flick on the next battle to claim the{' '}
            <span className="font-bold text-amber-300">+50 coin</span> victory reward!
          </div>
        )}

        {/* Continue Button */}
        <button
          type="button"
          onClick={onContinue}
          className="cta-glow-anim mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-yellow-200 bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 py-3 font-display text-2xl font-extrabold tracking-wider text-slate-950 transition-transform hover:scale-[1.02] active:translate-y-[2px] cursor-pointer"
        >
          <Play className="h-5 w-5 fill-slate-950 stroke-slate-950" />
          <span>CONTINUE</span>
        </button>
      </div>
    </div>
  );
}
