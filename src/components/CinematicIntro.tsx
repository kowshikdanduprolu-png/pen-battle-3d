import { FastForward, Play, Volume2, VolumeX } from 'lucide-react';
import { PenBattleLogo } from './GameIcons';

export interface IntroProgress {
  phase: 0 | 1 | 2 | 3 | 4; // 0: Mystery, 1: Challengers, 2: Epic Battle, 3: Game Reveal, 4: Start Game
  progress: number; // 0..1 across full sequence
  finished: boolean;
}

interface CinematicIntroProps {
  intro: IntroProgress;
  muted: boolean;
  onToggleMute: () => void;
  onSkip: () => void;
  onStartGame: () => void;
  onUserInteract: () => void;
}

const SCENE_COPY: Array<{ kicker: string; headline: string; sub: string }> = [
  {
    kicker: 'Scene 1 · The Mystery',
    headline: 'When the bell rings...',
    sub: 'The sunlit classroom desk becomes an arena.',
  },
  {
    kicker: 'Scene 2 · The Challengers',
    headline: 'Two Rivals. Iconic Pens.',
    sub: 'Pick your pen and take your mark across the bench.',
  },
  {
    kicker: 'Scene 3 · The Epic Pen Battle',
    headline: 'ONLY ONE PEN CAN WIN!',
    sub: 'Real physics. Slow-motion impact. Pure skill.',
  },
  {
    kicker: 'Scene 4 · The Game Reveal',
    headline: 'PEN BATTLE 3D',
    sub: '',
  },
  {
    kicker: 'Ready for Battle',
    headline: 'PEN BATTLE 3D',
    sub: '',
  },
];

const EMBERS = [
  { left: '8%', bottom: '18%', size: 5, dur: '4.4s', delay: '0s', drift: '18px' },
  { left: '16%', bottom: '8%', size: 4, dur: '3.9s', delay: '0.7s', drift: '-14px' },
  { left: '25%', bottom: '22%', size: 6, dur: '5.1s', delay: '1.2s', drift: '22px' },
  { left: '34%', bottom: '10%', size: 3, dur: '4.0s', delay: '0.4s', drift: '-18px' },
  { left: '44%', bottom: '16%', size: 5, dur: '4.8s', delay: '1.8s', drift: '16px' },
  { left: '53%', bottom: '12%', size: 4, dur: '3.7s', delay: '0.9s', drift: '-20px' },
  { left: '62%', bottom: '20%', size: 6, dur: '5.3s', delay: '1.5s', drift: '24px' },
  { left: '72%', bottom: '9%', size: 4, dur: '4.2s', delay: '0.3s', drift: '-16px' },
  { left: '81%', bottom: '24%', size: 5, dur: '4.6s', delay: '2.0s', drift: '15px' },
  { left: '90%', bottom: '14%', size: 4, dur: '4.1s', delay: '1.1s', drift: '-22px' },
  { left: '21%', bottom: '42%', size: 3, dur: '4.7s', delay: '0.5s', drift: '12px' },
  { left: '77%', bottom: '38%', size: 4, dur: '5.0s', delay: '1.4s', drift: '-12px' },
];

export function CinematicIntro({
  intro,
  muted,
  onToggleMute,
  onSkip,
  onStartGame,
  onUserInteract,
}: CinematicIntroProps) {
  const copy = SCENE_COPY[intro.phase] ?? SCENE_COPY[0];
  const isReveal = intro.phase >= 3 || intro.finished;
  const isFinale = intro.phase === 4 || intro.finished;

  // Scene 1 starts completely dark and lifts cleanly as classroom reveals (0..0.14 progress)
  const darkCurtainOpacity =
    intro.phase === 0 ? Math.max(0, 1 - intro.progress / 0.14) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden"
      onPointerDown={onUserInteract}
      role="region"
      aria-label="Pen Battle 3D Epic Trailer Introduction"
    >
      {/* Scene 1 dark opening curtain (lifts as the school bell rings) */}
      {darkCurtainOpacity > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-200"
          style={{ opacity: darkCurtainOpacity }}
        />
      )}

      {/* Scene 4 & 5 dark cinematic backdrop + floating golden embers (no backdrop-blur over WebGL) */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{
          opacity: isReveal ? 1 : 0,
          background:
            'radial-gradient(circle at 50% 42%, rgba(36,24,14,0.78) 0%, rgba(10,12,20,0.92) 55%, rgba(4,6,12,0.97) 100%)',
        }}
      >
        {isReveal && (
          <div className="absolute inset-0 overflow-hidden">
            {EMBERS.map((e, i) => (
              <span
                key={i}
                className="trailer-ember absolute rounded-full"
                style={
                  {
                    left: e.left,
                    bottom: e.bottom,
                    width: `${e.size}px`,
                    height: `${e.size}px`,
                    background:
                      i % 3 === 0
                        ? 'radial-gradient(circle, #fef08a 0%, #f59e0b 65%, transparent 100%)'
                        : 'radial-gradient(circle, #fde68a 0%, #ea580c 70%, transparent 100%)',
                    boxShadow: '0 0 10px rgba(250, 204, 21, 0.85)',
                    '--dur': e.dur,
                    '--delay': e.delay,
                    '--drift-x': e.drift,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* Top cinematic bar: Sound ON/OFF & smaller Skip Intro */}
      <div className="relative z-10 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/40 to-transparent px-4 py-3 sm:px-6 sm:py-4">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/30 bg-[rgba(14,18,28,0.9)] px-3.5 py-2 text-xs font-bold text-white shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-red-300" />
          ) : (
            <Volume2 className="h-4 w-4 text-amber-300" />
          )}
          <span className="whitespace-nowrap">{muted ? 'Sound OFF' : 'Sound ON'}</span>
        </button>

        {!isFinale && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-[rgba(14,18,28,0.9)] px-3.5 py-1.5 text-xs font-bold text-amber-200 shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <span className="whitespace-nowrap">SKIP INTRO</span>
            <FastForward className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Center Stage: Scene 3 Dramatic Impact Callout & Scene 4/5 Game Reveal */}
      <div className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-center px-4 text-center overflow-y-auto">
        {intro.phase === 2 && !isReveal && (
          <div className="flex flex-col items-center">
            <div className="rounded-full border border-amber-300/60 bg-[rgba(18,12,8,0.8)] px-4 py-1 text-[11px] font-bold tracking-[0.22em] text-amber-300 uppercase">
              Slow-Motion Clash
            </div>
            <h2
              className="mt-2 font-display text-4xl sm:text-5xl md:text-6xl font-black italic tracking-wider text-yellow-300"
              style={{
                textShadow:
                  '0 4px 0 #7c2d12, 0 0 28px rgba(250,204,21,0.75), 0 8px 22px rgba(0,0,0,0.85)',
                textWrap: 'balance',
              }}
            >
              ONLY ONE PEN CAN WIN!
            </h2>
          </div>
        )}

        {isReveal && (
          <div className="flex max-w-xl flex-col items-center py-2">
            <div
              className="w-[245px] sm:w-[330px] md:w-[390px] transition-transform duration-700"
              style={{
                filter:
                  'drop-shadow(0 0 26px rgba(250,204,21,0.52)) drop-shadow(0 12px 26px rgba(0,0,0,0.85))',
              }}
            >
              <PenBattleLogo className="w-full h-auto" />
            </div>

            <div className="mt-2 flex flex-col items-center gap-0.5 sm:gap-1">
              <p
                className="font-display text-xl sm:text-2xl md:text-3xl font-extrabold tracking-[0.1em] text-white"
                style={{ textShadow: '0 3px 12px rgba(0,0,0,0.85)' }}
              >
                CHOOSE YOUR PEN.
              </p>
              <p
                className="font-display text-xl sm:text-2xl md:text-3xl font-extrabold tracking-[0.1em] text-amber-200"
                style={{ textShadow: '0 3px 12px rgba(0,0,0,0.85)' }}
              >
                CHALLENGE YOUR OPPONENT.
              </p>
              <p
                className="font-display text-2xl sm:text-3xl md:text-4xl font-black italic tracking-[0.12em] text-yellow-300"
                style={{
                  textShadow: '0 3px 0 #78350f, 0 0 20px rgba(250,204,21,0.55)',
                }}
              >
                BECOME THE CHAMPION.
              </p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStartGame();
              }}
              className="pointer-events-auto cta-glow-anim mt-5 sm:mt-6 flex items-center justify-center gap-2.5 rounded-2xl border-2 border-yellow-200 bg-gradient-to-b from-amber-300 via-amber-500 to-orange-600 px-9 py-3.5 sm:px-12 sm:py-4 font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-slate-950 transition-transform duration-150 hover:scale-[1.04] hover:brightness-105 active:translate-y-[3px] active:scale-[0.99] cursor-pointer"
            >
              <Play className="h-6 w-6 sm:h-7 sm:w-7 fill-slate-950 stroke-slate-950" />
              <span>START GAME</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSkip();
              }}
              className="pointer-events-auto mt-3 flex items-center gap-1 rounded-full border border-white/20 bg-[rgba(14,18,28,0.8)] px-3.5 py-1 text-[11px] font-bold tracking-wider text-slate-200 hover:border-amber-300/60 hover:text-amber-200 cursor-pointer"
            >
              <span>SKIP INTRO</span>
              <FastForward className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom Cinematic Letterbox Bar (Story Text & Thin Progress Line during Scenes 1-3) */}
      <div className="relative z-10 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-5 pb-4 pt-6 sm:px-8 sm:pb-5">
        {!isReveal && (
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-[11px] font-bold tracking-[0.2em] text-amber-300 uppercase">
              {copy.kicker}
            </div>
            {intro.phase !== 2 && (
              <h2
                className="mt-0.5 font-display text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-wide text-white game-hud-text-shadow"
                style={{ textWrap: 'balance' }}
              >
                {copy.headline}
              </h2>
            )}
            {copy.sub && (
              <p className="mt-0.5 text-xs sm:text-sm font-medium text-slate-200 game-hud-text-shadow">
                {copy.sub}
              </p>
            )}
            <div className="mx-auto mt-3 h-1 w-full max-w-xs overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-[width] duration-150"
                style={{ width: `${Math.round(intro.progress * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
