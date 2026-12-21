import { useMemo, useState } from 'react';
import { ArrowUp, Check, Search, Sparkles, X } from 'lucide-react';
import {
  getEffectivePenStats,
  getNextStatValue,
  getPenPowerRating,
  getPenSpec,
  getPenUpgradeLevels,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  PENS,
  RARITY_STYLE,
  STAT_LABELS,
} from '../data/pens';
import type { PenId, PenRarity, PenStatKey, SaveData } from '../types/game';
import { CoinIcon, PenPreviewSvg } from './GameIcons';
import { PenPreview3D } from './PenPreview3D';

interface PenShopModalProps {
  save: SaveData;
  onClose: () => void;
  onBuyPen: (penId: PenId) => void;
  onSelectPen: (penId: PenId) => void;
  onUpgradePenStat: (penId: PenId, stat: PenStatKey) => void;
}

type ShopFilter = 'all' | 'exclusive' | 'owned' | PenRarity;

const STAT_KEYS: PenStatKey[] = ['power', 'speed', 'accuracy', 'stability'];
const FILTERS: Array<{ id: ShopFilter; label: string }> = [
  { id: 'all', label: 'All 32' },
  { id: 'exclusive', label: 'New 20' },
  { id: 'owned', label: 'Owned' },
  { id: 'Common', label: 'Common' },
  { id: 'Rare', label: 'Rare' },
  { id: 'Epic', label: 'Epic' },
  { id: 'Legendary', label: 'Legendary' },
  { id: 'Mythical', label: 'Mythical' },
];

export function PenShopModal({
  save,
  onClose,
  onBuyPen,
  onSelectPen,
  onUpgradePenStat,
}: PenShopModalProps) {
  const [focusedPenId, setFocusedPenId] = useState<PenId>(save.selectedPen);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ShopFilter>('all');

  const focusedPen = getPenSpec(focusedPenId);
  const equippedPen = getPenSpec(save.selectedPen);
  const focusedOwned = save.ownedPens.includes(focusedPen.id);
  const focusedEquipped = save.selectedPen === focusedPen.id;
  const focusedCanAfford = save.coins >= focusedPen.price;

  const focusedUpgrades = getPenUpgradeLevels(save.penUpgrades, focusedPen.id);
  const focusedStats = getEffectivePenStats(focusedPen, focusedUpgrades);
  const focusedRating = getPenPowerRating(focusedStats);

  const equippedStats = getEffectivePenStats(
    equippedPen,
    getPenUpgradeLevels(save.penUpgrades, equippedPen.id)
  );
  const equippedRating = getPenPowerRating(equippedStats);
  const ratingDelta = focusedRating - equippedRating;

  const filteredPens = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PENS.filter((pen) => {
      if (filter === 'exclusive' && !pen.isExclusive) return false;
      if (filter === 'owned' && !save.ownedPens.includes(pen.id)) return false;
      if (
        filter !== 'all' &&
        filter !== 'exclusive' &&
        filter !== 'owned' &&
        pen.rarity !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        pen.name.toLowerCase().includes(q) ||
        pen.abilityName.toLowerCase().includes(q) ||
        pen.rarity.toLowerCase().includes(q) ||
        pen.tagline.toLowerCase().includes(q)
      );
    });
  }, [filter, search, save.ownedPens]);

  const focusedRarity = RARITY_STYLE[focusedPen.rarity];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Pen Collection & 3D Upgrade Shop"
    >
      <div
        className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-amber-300/45 bg-[#0e1422] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#090e19] px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-amber-300">
              Pen Collection &amp; Upgrade Shop
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-300">
              32 pens · 20 exclusives · Individual 5-level stat upgrades
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-slate-900 px-3 py-1.5 text-sm font-extrabold tabular-nums text-amber-300">
              <CoinIcon size={18} />
              <span>{save.coins.toLocaleString()}</span>
            </div>
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              aria-label="Close Shop"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main Content: 3D Showcase Inspector + Filterable Grid */}
        <div className="flex flex-1 flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* LEFT / TOP: Live 3D Rotating Preview, Comparison & Upgrades */}
          <div className="modal-scroll shrink-0 lg:w-[400px] xl:w-[430px] overflow-y-auto border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0b101d] p-3.5 sm:p-4 max-h-[50vh] lg:max-h-none">
            <PenPreview3D pen={focusedPen} />

            {/* Pen Title + Rarity + Power Rating */}
            <div className="mt-3 flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-display text-2xl font-black tracking-wide text-white">
                    {focusedPen.name}
                  </h3>
                  <span
                    className="rounded px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase"
                    style={{
                      color: focusedRarity.color,
                      backgroundColor: focusedRarity.bg,
                      border: `1px solid ${focusedRarity.border}`,
                    }}
                  >
                    {focusedRarity.label}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-300">{focusedPen.tagline}</p>
              </div>
              <div className="shrink-0 rounded-xl border border-white/15 bg-slate-900/90 px-2.5 py-1.5 text-center">
                <div className="text-[9px] font-bold uppercase text-slate-400">Power</div>
                <div className="font-display text-2xl font-black leading-none tabular-nums text-amber-300">
                  {focusedRating}
                </div>
              </div>
            </div>

            {/* Special Ability Line */}
            <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/75 px-3 py-2 text-xs">
              <Sparkles className="h-4 w-4 shrink-0" style={{ color: focusedPen.abilityColor }} />
              <span className="font-semibold text-slate-300">Ability:</span>
              <span className="font-bold" style={{ color: focusedPen.abilityColor }}>
                {focusedPen.abilityName}
              </span>
            </div>

            {/* Buy / Select Primary Action */}
            <div className="mt-3">
              {focusedEquipped ? (
                <div className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-600/25 py-2.5 text-sm font-extrabold text-emerald-200">
                  <Check className="h-4 w-4" /> Equipped for Battle
                </div>
              ) : focusedOwned ? (
                <button
                  onClick={() => onSelectPen(focusedPen.id)}
                  className="w-full rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 py-2.5 text-sm font-extrabold text-white shadow hover:brightness-105 active:translate-y-[1px] cursor-pointer"
                >
                  Select for Battle
                </button>
              ) : (
                <button
                  onClick={() => onBuyPen(focusedPen.id)}
                  disabled={!focusedCanAfford}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold shadow ${
                    focusedCanAfford
                      ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 text-slate-950 hover:brightness-105 cursor-pointer'
                      : 'cursor-not-allowed border border-white/10 bg-slate-800 text-slate-400'
                  }`}
                >
                  <CoinIcon size={17} />
                  <span>
                    {focusedCanAfford
                      ? `Buy Pen · ${focusedPen.price.toLocaleString()}`
                      : `Need ${(focusedPen.price - save.coins).toLocaleString()} More Coins`}
                  </span>
                </button>
              )}
            </div>

            {/* Power Comparison vs Currently Equipped Pen */}
            {!focusedEquipped && (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-xs">
                <span className="text-slate-400">
                  vs <strong className="text-white">{equippedPen.name}</strong> ({equippedRating})
                </span>
                <span
                  className={`font-extrabold tabular-nums ${
                    ratingDelta > 0
                      ? 'text-emerald-300'
                      : ratingDelta < 0
                        ? 'text-red-300'
                        : 'text-slate-300'
                  }`}
                >
                  {ratingDelta > 0 ? `+${ratingDelta} Better` : ratingDelta < 0 ? `${ratingDelta} Lower` : 'Equal Power'}
                </span>
              </div>
            )}

            {/* 4 Individual Stat Progress Bars + 5-Level Upgrade Controls */}
            <div className="mt-3.5 space-y-2.5">
              {STAT_KEYS.map((key) => {
                const meta = STAT_LABELS[key];
                const curLv = focusedUpgrades[key];
                const curVal = focusedStats[key];
                const nextVal = getNextStatValue(focusedPen, key, focusedUpgrades);
                const cost = getUpgradeCost(focusedPen, key, curLv);
                const isMax = curLv >= MAX_UPGRADE_LEVEL;
                const canUpgrade = focusedOwned && !isMax && save.coins >= cost;
                const deltaVsEq = curVal - equippedStats[key];

                return (
                  <div
                    key={key}
                    className="rounded-xl border border-white/10 bg-slate-900/75 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold uppercase tracking-wide" style={{ color: meta.color }}>
                          {meta.label}
                        </span>
                        <span className="text-[10px] text-slate-400">Lv. {curLv}/{MAX_UPGRADE_LEVEL}</span>
                      </div>
                      <div className="flex items-center gap-1.5 tabular-nums">
                        <span className="font-extrabold text-white">{curVal}</span>
                        {!isMax && (
                          <span className="text-[11px] font-bold text-emerald-300">
                            → {nextVal}
                          </span>
                        )}
                        {!focusedEquipped && deltaVsEq !== 0 && (
                          <span
                            className={`text-[10px] font-bold ${
                              deltaVsEq > 0 ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            ({deltaVsEq > 0 ? `+${deltaVsEq}` : deltaVsEq})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Animated Progress Bar with Next-Level Preview Segment */}
                    <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-950 ring-1 ring-white/10">
                      {!isMax && (
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-emerald-400/45 transition-[width] duration-300"
                          style={{ width: `${nextVal}%` }}
                        />
                      )}
                      <div
                        className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300"
                        style={{
                          width: `${curVal}%`,
                          backgroundColor: meta.color,
                        }}
                      />
                    </div>

                    {/* Level Pips + Upgrade Button */}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                          <span
                            key={idx}
                            className="h-1.5 w-4 rounded-full transition-colors"
                            style={{
                              backgroundColor: idx < curLv ? meta.color : 'rgba(255,255,255,0.14)',
                            }}
                          />
                        ))}
                      </div>

                      {isMax ? (
                        <span className="text-[10px] font-extrabold text-amber-300">
                          Max Level Reached
                        </span>
                      ) : !focusedOwned ? (
                        <span className="text-[10px] font-semibold text-slate-400">
                          Buy to Upgrade
                        </span>
                      ) : (
                        <button
                          onClick={() => onUpgradePenStat(focusedPen.id, key)}
                          disabled={!canUpgrade}
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-transform active:scale-95 ${
                            canUpgrade
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                              : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          <ArrowUp className="h-3 w-3 stroke-[3]" />
                          <span>Lv.{curLv + 1} · {cost.toLocaleString()}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT / BOTTOM: Search, Rarity Filters & 32-Pen Grid */}
          <div className="flex flex-1 flex-col lg:min-h-0 lg:overflow-hidden p-3.5 sm:p-4">
            {/* Search & Rarity Filter Row */}
            <div className="shrink-0 space-y-2.5 pb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pens, abilities, or rarity..."
                  className="w-full rounded-xl border border-white/15 bg-slate-900/90 py-2 pl-9 pr-3 text-xs sm:text-sm text-white placeholder-slate-400 outline-none focus:border-amber-300"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {FILTERS.map((f) => {
                  const active = filter === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setFilter(f.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'border border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Responsive Pen Grid */}
            <div className="flex-1 lg:modal-scroll lg:overflow-y-auto pr-1">
              {filteredPens.length === 0 ? (
                <div className="flex h-40 flex-col items-center justify-center rounded-2xl border border-white/10 bg-slate-900/50 text-center text-sm text-slate-400">
                  No pens match your search or filter.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                  {filteredPens.map((pen) => {
                    const owned = save.ownedPens.includes(pen.id);
                    const equipped = save.selectedPen === pen.id;
                    const isFocused = focusedPenId === pen.id;
                    const rStyle = RARITY_STYLE[pen.rarity];
                    const pStats = getEffectivePenStats(
                      pen,
                      getPenUpgradeLevels(save.penUpgrades, pen.id)
                    );
                    const rating = getPenPowerRating(pStats);

                    return (
                      <button
                        key={pen.id}
                        type="button"
                        onClick={() => setFocusedPenId(pen.id)}
                        className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition-transform active:scale-[0.98] cursor-pointer ${
                          isFocused
                            ? 'ring-2 ring-amber-300 bg-slate-800/95'
                            : 'bg-slate-900/85 hover:bg-slate-800/80'
                        }`}
                        style={{
                          borderColor: isFocused ? '#fde047' : rStyle.border,
                        }}
                      >
                        <div>
                          <div
                            className="flex h-12 items-center justify-center rounded-lg px-1.5"
                            style={{
                              background: `radial-gradient(circle at 50% 60%, ${rStyle.glow}, rgba(15,23,42,0.85))`,
                            }}
                          >
                            <PenPreviewSvg pen={pen} />
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-1">
                            <span className="truncate text-xs font-extrabold text-white">
                              {pen.name}
                            </span>
                            <span className="shrink-0 text-[10px] font-black tabular-nums text-amber-300">
                              {rating}
                            </span>
                          </div>

                          <div className="mt-0.5 flex items-center justify-between text-[10px]">
                            <span className="font-bold" style={{ color: rStyle.color }}>
                              {rStyle.label}
                            </span>
                            {equipped ? (
                              <span className="font-extrabold text-emerald-300">Equipped</span>
                            ) : owned ? (
                              <span className="font-bold text-sky-300">Owned</span>
                            ) : (
                              <span className="flex items-center gap-0.5 font-bold tabular-nums text-amber-300">
                                <CoinIcon size={11} />
                                {pen.price.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
