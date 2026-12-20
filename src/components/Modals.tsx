import { useEffect, useState } from 'react';
import { Check, Lock, RotateCcw, UserPen, Volume2, VolumeX, X } from 'lucide-react';
import { DRAGONS } from '../data/dragons';
import { PENS } from '../data/pens';
import type {
  ActiveModal,
  CameraPreset,
  Difficulty,
  GameMode,
  GraphicsQuality,
  PenId,
  SaveData,
  TrophyId,
} from '../types/game';
import {
  CoinIcon,
  DragonEggIcon,
  GiftIcon,
  PenPreviewSvg,
  StudentAvatar,
} from './GameIcons';
import { TROPHY_META, TrophyBadgeSvg } from './VictoryModal';

const TROPHY_ORDER: TrophyId[] = ['bronze', 'silver', 'gold', 'diamond'];

interface ModalsProps {
  active: ActiveModal;
  save: SaveData;
  onClose: () => void;
  onResetPens: () => void;
  onResetMatch: () => void;
  onSelectCamera: (preset: CameraPreset) => void;
  onUpdateSettings: (partial: Partial<SaveData['settings']>) => void;
  onUpdateName: (name: string) => void;
  onOpenChangeName: () => void;
  onBuyPen: (penId: PenId) => void;
  onSelectPen: (penId: PenId) => void;
  onClaimDailyCoins: () => void;
  onClaimBonusCoins: (amount: number) => void;
  onResetAllSave: () => void;
}

function ModalFrame({
  title,
  subtitle,
  onClose,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[88vh] w-full flex-col overflow-hidden rounded-2xl border border-amber-300/40 bg-[#171d29] text-white shadow-2xl ${
          wide ? 'max-w-3xl' : 'max-w-md'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-[#111621] px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-wide text-amber-300">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-300">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="modal-scroll overflow-y-auto p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
}

export function GameModals(props: ModalsProps) {
  const { active, save, onClose } = props;
  const [nameInput, setNameInput] = useState(save.playerName);
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    if (active === 'profile') {
      setNameInput(save.playerName);
      setNameError('');
    }
  }, [active, save.playerName]);

  if (!active) return null;

  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyClaimed = save.dailyClaimDate === todayKey;

  if (active === 'pause') {
    return (
      <ModalFrame title="Paused" subtitle="Match & classroom camera controls" onClose={onClose}>
        <div className="flex flex-col gap-2.5">
          <button
            onClick={onClose}
            className="w-full rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-2.5 text-sm font-extrabold text-white shadow hover:brightness-105"
          >
            Resume Match
          </button>
          <button
            onClick={() => {
              props.onResetPens();
              onClose();
            }}
            className="w-full rounded-xl border border-white/20 bg-slate-800 py-2.5 text-sm font-bold text-white hover:bg-slate-700"
          >
            Reset Pen Positions
          </button>
          <button
            onClick={() => {
              props.onResetMatch();
              onClose();
            }}
            className="w-full rounded-xl border border-amber-400/40 bg-amber-900/40 py-2.5 text-sm font-bold text-amber-200 hover:bg-amber-800/50"
          >
            Restart Match (0 - 0)
          </button>

          <div className="mt-2 border-t border-white/10 pt-3">
            <div className="mb-2 text-xs font-semibold text-slate-300">Camera Angle</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['match', 'Match View'],
                  ['overview', 'High Desk'],
                  ['side', 'Side Angle'],
                ] as Array<[CameraPreset, string]>
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  onClick={() => props.onSelectCamera(preset)}
                  className={`rounded-lg border px-2 py-2 text-xs font-bold transition-colors ${
                    save.settings.cameraPreset === preset
                      ? 'border-amber-300 bg-amber-500/25 text-amber-200'
                      : 'border-white/15 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => props.onUpdateSettings({ soundEnabled: !save.settings.soundEnabled })}
            className="mt-1 flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800/70 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            {save.settings.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            Sound Effects: {save.settings.soundEnabled ? 'On' : 'Off'}
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (active === 'settings') {
    return (
      <ModalFrame title="Settings" subtitle="Controls, match mode, and audio saved locally" onClose={onClose}>
        <div className="flex flex-col gap-4">
          {/* Game Mode */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">Game Mode</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['cpu', 'vs Computer'],
                  ['local2p', 'Local 2-Player'],
                ] as Array<[GameMode, string]>
              ).map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => props.onUpdateSettings({ mode: m })}
                  className={`rounded-lg border py-2 text-xs font-bold ${
                    save.settings.mode === m
                      ? 'border-sky-300 bg-sky-600/35 text-white'
                      : 'border-white/15 bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">Computer Difficulty</div>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => (
                <button
                  key={diff}
                  onClick={() => props.onUpdateSettings({ difficulty: diff })}
                  className={`rounded-lg border py-2 text-xs font-bold capitalize ${
                    save.settings.difficulty === diff
                      ? 'border-amber-300 bg-amber-500/30 text-amber-200'
                      : 'border-white/15 bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          {/* Graphics Quality */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">Graphics</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['auto', 'Auto'],
                  ['high', 'High'],
                  ['performance', 'Smooth'],
                ] as Array<[GraphicsQuality, string]>
              ).map(([q, label]) => (
                <button
                  key={q}
                  onClick={() => props.onUpdateSettings({ graphics: q })}
                  className={`rounded-lg border py-2 text-xs font-bold ${
                    save.settings.graphics === q
                      ? 'border-emerald-300 bg-emerald-600/30 text-emerald-100'
                      : 'border-white/15 bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-col gap-2">
            <button
              onClick={() => props.onUpdateSettings({ soundEnabled: !save.settings.soundEnabled })}
              className="flex items-center justify-between rounded-xl border border-white/15 bg-slate-800/80 px-3.5 py-2.5 text-sm font-semibold"
            >
              <span>Sound Effects</span>
              <span className={save.settings.soundEnabled ? 'text-emerald-300' : 'text-slate-400'}>
                {save.settings.soundEnabled ? 'On' : 'Off'}
              </span>
            </button>

            <button
              onClick={() => props.onUpdateSettings({ showGuide: !save.settings.showGuide })}
              className="flex items-center justify-between rounded-xl border border-white/15 bg-slate-800/80 px-3.5 py-2.5 text-sm font-semibold"
            >
              <span>Initial Aim Guide</span>
              <span className={save.settings.showGuide ? 'text-emerald-300' : 'text-slate-400'}>
                {save.settings.showGuide ? 'On' : 'Off'}
              </span>
            </button>
          </div>

          <button
            onClick={props.onResetAllSave}
            className="mt-1 flex items-center justify-center gap-2 rounded-xl border border-red-400/35 bg-red-950/40 py-2 text-xs font-bold text-red-200 hover:bg-red-900/50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Saved Progress
          </button>
        </div>
      </ModalFrame>
    );
  }

  if (active === 'profile') {
    const accuracy =
      save.stats.totalShots > 0
        ? Math.round((save.stats.totalHits / save.stats.totalShots) * 100)
        : 0;
    return (
      <ModalFrame title="My Profile" subtitle="Progress saved in browser local storage" onClose={onClose}>
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-amber-400">
            <StudentAvatar size={64} />
          </div>
          <div className="flex-1">
            <label htmlFor="profile-name-input" className="text-[11px] font-semibold text-slate-400">
              Player Name
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="profile-name-input"
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value.slice(0, 18));
                  if (nameError) setNameError('');
                }}
                placeholder="Enter your player name"
                maxLength={18}
                className={`w-full rounded-lg border bg-slate-900 px-3 py-1.5 text-sm font-bold text-white outline-none ${
                  nameError ? 'border-red-400' : 'border-white/20 focus:border-amber-300'
                }`}
              />
              <button
                onClick={() => {
                  const trimmed = nameInput.trim();
                  if (!trimmed) {
                    setNameError('Name cannot be empty.');
                    return;
                  }
                  setNameError('');
                  props.onUpdateName(trimmed);
                }}
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
              >
                Save
              </button>
            </div>
            {nameError && (
              <p className="mt-1 text-[11px] font-semibold text-red-300">{nameError}</p>
            )}
          </div>
        </div>

        <button
          onClick={props.onOpenChangeName}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-900/35 py-2 text-xs font-bold text-sky-100 hover:bg-sky-800/45"
        >
          <UserPen className="h-3.5 w-3.5" />
          Change Name
        </button>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {[
            ['Level', `${save.level}`],
            ['Coins', save.coins.toLocaleString()],
            ['Wins', `${save.stats.wins}`],
            ['Win Streak', `${save.stats.winStreak}`],
            ['Best Streak', `${save.stats.bestWinStreak}`],
            ['Hit Rate', `${accuracy}%`],
          ].map(([label, val]) => (
            <div key={label} className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
              <div className="text-[11px] text-slate-400">{label}</div>
              <div className="mt-0.5 font-display text-2xl font-bold tabular-nums text-white">{val}</div>
            </div>
          ))}
        </div>

        {/* Trophy Collection */}
        <div className="mt-4 rounded-2xl border border-amber-300/30 bg-slate-900/75 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold tracking-wide text-amber-300 uppercase">
              Battle Trophies
            </span>
            <span className="text-[11px] font-bold tabular-nums text-slate-300">
              {save.trophies.length} / {TROPHY_ORDER.length}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-4 gap-2">
            {TROPHY_ORDER.map((tid) => {
              const unlocked = save.trophies.includes(tid);
              const meta = TROPHY_META[tid];
              return (
                <div
                  key={tid}
                  className={`flex flex-col items-center rounded-xl border p-2 text-center ${
                    unlocked
                      ? 'border-amber-300/50 bg-amber-500/10'
                      : 'border-white/10 bg-slate-950/60 opacity-60'
                  }`}
                >
                  <TrophyBadgeSvg id={tid} size={36} locked={!unlocked} />
                  <span className="mt-1 text-[10px] font-extrabold text-white">
                    {meta.name}
                  </span>
                  <span className="text-[9px] text-slate-400">
                    {unlocked ? 'Unlocked' : `${meta.winsRequired} ${meta.winsRequired === 1 ? 'win' : 'wins'}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 px-3.5 py-2 text-xs text-slate-300">
          <span>Pens Owned: <strong className="text-white">{save.ownedPens.length} / {PENS.length}</strong></span>
          <span>Shots: <strong className="text-white">{save.stats.totalShots}</strong></span>
          <span>Hits: <strong className="text-white">{save.stats.totalHits}</strong></span>
        </div>
      </ModalFrame>
    );
  }

  if (active === 'shop') {
    return (
      <ModalFrame
        title="Pen Collection & Shop"
        subtitle="Buy and equip any of the 12 pens directly onto the 3D desk"
        onClose={onClose}
        wide
      >
        <div className="mb-3 flex items-center justify-between text-xs text-slate-300">
          <span>Your Balance:</span>
          <span className="flex items-center gap-1.5 font-extrabold tabular-nums text-amber-300 text-sm">
            <CoinIcon size={18} />
            {save.coins.toLocaleString()}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
          {PENS.map((pen) => {
            const owned = save.ownedPens.includes(pen.id);
            const equipped = save.selectedPen === pen.id;
            const canAfford = save.coins >= pen.price;
            return (
              <div
                key={pen.id}
                className={`flex flex-col justify-between rounded-xl border p-3 transition-colors ${
                  equipped
                    ? 'border-amber-300 bg-amber-500/15'
                    : 'border-white/10 bg-slate-900/80'
                }`}
              >
                <div>
                  <div className="rounded-lg bg-gradient-to-b from-amber-100/15 to-amber-900/20 px-2 py-2">
                    <PenPreviewSvg pen={pen} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white">{pen.name}</span>
                    {!owned && (
                      <span className="flex items-center gap-1 text-xs font-bold tabular-nums text-amber-300">
                        <CoinIcon size={14} />
                        {pen.price.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{pen.tagline}</p>
                </div>

                <div className="mt-2.5">
                  {equipped ? (
                    <div className="flex items-center justify-center gap-1 rounded-lg bg-emerald-600/35 py-1.5 text-xs font-bold text-emerald-200 border border-emerald-400/40">
                      <Check className="h-3.5 w-3.5" /> Selected
                    </div>
                  ) : owned ? (
                    <button
                      onClick={() => props.onSelectPen(pen.id)}
                      className="w-full rounded-lg bg-sky-600 py-1.5 text-xs font-bold text-white hover:bg-sky-500"
                    >
                      Select
                    </button>
                  ) : (
                    <button
                      onClick={() => props.onBuyPen(pen.id)}
                      disabled={!canAfford}
                      className={`w-full rounded-lg py-1.5 text-xs font-bold ${
                        canAfford
                          ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 hover:brightness-105'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      Buy · {pen.price.toLocaleString()}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-slate-400">
          Phase 2 will expand this view with a dedicated close-up 3D rotating showcase for each pen.
        </p>
      </ModalFrame>
    );
  }

  if (active === 'rewards') {
    const nextEggLevel = Math.ceil((save.level + 0.01) / 10) * 10;
    return (
      <ModalFrame title="Rewards" subtitle="Daily coin gift & level milestone eggs" onClose={onClose}>
        <div className="flex items-center gap-3 rounded-xl border border-amber-300/35 bg-amber-950/35 p-3.5">
          <GiftIcon size={40} />
          <div className="flex-1">
            <div className="text-sm font-bold text-white">Daily Classroom Bonus</div>
            <div className="text-xs text-amber-200">+250 coins once per day</div>
          </div>
          <button
            onClick={props.onClaimDailyCoins}
            disabled={dailyClaimed}
            className={`rounded-lg px-3.5 py-2 text-xs font-extrabold ${
              dailyClaimed
                ? 'cursor-not-allowed bg-slate-800 text-slate-400'
                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
            }`}
          >
            {dailyClaimed ? 'Claimed' : 'Claim'}
          </button>
        </div>

        <div className="mt-4 space-y-2">
          <div className="text-xs font-semibold text-slate-300">Dragon Egg Milestones (Every 10 Levels)</div>
          {[10, 20, 30].map((lvl) => {
            const reached = save.level >= lvl;
            return (
              <div
                key={lvl}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/75 px-3.5 py-2.5 text-xs"
              >
                <span className="font-bold text-white">Level {lvl} Milestone · 1 Dragon Egg</span>
                <span className={reached ? 'font-bold text-emerald-300' : 'text-slate-400'}>
                  {reached ? 'Unlocked' : `${lvl - save.level} lvls left`}
                </span>
              </div>
            );
          })}
          <p className="pt-1 text-[11px] text-slate-400">
            Next milestone egg at Level {nextEggLevel}. Full egg-hatching animation arrives in Phase 5.
          </p>
        </div>
      </ModalFrame>
    );
  }

  if (active === 'eggs') {
    return (
      <ModalFrame title="Dragon Egg" subtitle="Milestone egg inventory" onClose={onClose}>
        <div className="flex flex-col items-center text-center">
          <DragonEggIcon size={76} />
          <div className="mt-2 font-display text-3xl font-extrabold text-amber-300">
            {save.availableEggs} Egg Ready
          </div>
          <p className="mt-1.5 max-w-xs text-xs text-slate-300">
            Earn 1 Dragon Egg every 10 completed levels (each milestone can be claimed once).
          </p>
          <div className="mt-4 w-full rounded-xl border border-purple-400/35 bg-purple-950/35 p-3 text-xs text-purple-100">
            Phase 5 will add the full 3D cracking &amp; hatching animation with bonus coin payouts for all 8 dragons.
          </div>
        </div>
      </ModalFrame>
    );
  }

  if (active === 'dragons') {
    return (
      <ModalFrame
        title="Dragon Collection"
        subtitle={`${save.unlockedDragons.length} / ${DRAGONS.length} dragons discovered`}
        onClose={onClose}
        wide
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {DRAGONS.map((d) => {
            const owned = save.unlockedDragons.includes(d.id);
            return (
              <div
                key={d.id}
                className="flex flex-col items-center rounded-xl border p-3 text-center"
                style={{
                  borderColor: owned ? d.accentColor : 'rgba(255,255,255,0.12)',
                  background: owned
                    ? `linear-gradient(160deg, ${d.primaryColor}33, #0f172a)`
                    : 'rgba(15,23,42,0.75)',
                }}
              >
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full text-xl font-black text-white shadow-inner"
                  style={{
                    background: `radial-gradient(circle at 35% 30%, ${d.accentColor}, ${d.primaryColor}, ${d.secondaryColor})`,
                    opacity: owned ? 1 : 0.45,
                  }}
                >
                  {owned ? d.name[0] : <Lock className="h-5 w-5" />}
                </div>
                <div className="mt-2 text-xs font-bold text-white">{d.name}</div>
                <div className="text-[10px] text-slate-400">
                  {d.element} · {d.rarity}
                </div>
                <div className="mt-1 text-[10px] font-semibold text-amber-300">
                  +{d.coinBonus} coins
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-slate-400">
          Hatching animation and egg opening rewards are scheduled for Phase 5.
        </p>
      </ModalFrame>
    );
  }

  // active === 'coins'
  return (
    <ModalFrame title="Coins" subtitle="Earn coins from scoring hits & daily rewards" onClose={onClose}>
      <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-950/35 py-3">
        <CoinIcon size={28} />
        <span className="font-display text-3xl font-extrabold tabular-nums text-amber-300">
          {save.coins.toLocaleString()}
        </span>
      </div>
      <div className="mt-3 space-y-2">
        <button
          onClick={() => props.onClaimBonusCoins(250)}
          className="flex w-full items-center justify-between rounded-xl border border-emerald-400/40 bg-emerald-900/35 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800/45"
        >
          <span>Practice Match Reward</span>
          <span className="text-amber-300">+250 Coins</span>
        </button>
        <p className="text-[11px] text-slate-400">
          Tip: Hit the opponent&apos;s pen while keeping both pens on the desk to earn +10 points, +60 XP, and +40 coins per hit!
        </p>
      </div>
    </ModalFrame>
  );
}
