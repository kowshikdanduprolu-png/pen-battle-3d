import { useState, type FormEvent } from 'react';
import { ArrowRight, UserRound } from 'lucide-react';
import { PenBattleLogo, StudentAvatar } from './GameIcons';

interface LoginScreenProps {
  initialName: string;
  isReturning: boolean;
  onContinue: (name: string) => void;
}

export function LoginScreen({
  initialName,
  isReturning,
  onContinue,
}: LoginScreenProps) {
  const [name, setName] = useState(isReturning ? initialName : '');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter your player name to continue.');
      return;
    }
    setError('');
    onContinue(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto p-3 sm:p-4"
      style={{
        background:
          'radial-gradient(circle at 50% 35%, rgba(28, 22, 16, 0.25) 0%, rgba(16, 12, 9, 0.68) 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-heading"
    >
      {/* Subtle warm golden corner vignette framing the live 3D classroom */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(16, 22, 34, 0.55) 0%, rgba(16, 22, 34, 0.1) 45%, rgba(16, 22, 34, 0.6) 100%)',
        }}
      />

      {/* Main 3D-style Game Login Card (solid translucent surface, no backdrop-blur over WebGL) */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="relative w-full max-w-[430px] rounded-3xl border-2 border-amber-300/80 bg-[rgba(18,24,38,0.92)] px-6 py-6 sm:px-8 sm:py-7 text-center shadow-[0_22px_55px_rgba(0,0,0,0.72),0_4px_0_#78350f,inset_0_1px_0_rgba(255,255,255,0.28)]"
      >
        {/* Top glossy bevel highlight strip */}
        <div
          className="pointer-events-none absolute inset-x-6 top-0 h-[3px] rounded-b-full"
          style={{
            background:
              'linear-gradient(90deg, rgba(250,204,21,0) 0%, rgba(254,240,138,0.95) 50%, rgba(250,204,21,0) 100%)',
          }}
        />

        {/* PEN BATTLE 3D Emblem */}
        <div className="mx-auto -mt-12 sm:-mt-14 w-[240px] sm:w-[275px]">
          <PenBattleLogo className="w-full h-auto drop-shadow-[0_8px_16px_rgba(0,0,0,0.7)]" />
        </div>

        {/* Heading */}
        <h1
          id="login-heading"
          className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-white game-hud-text-shadow"
          style={{ textWrap: 'balance' }}
        >
          WELCOME TO PEN BATTLE 3D
        </h1>

        <p className="mt-1 text-xs sm:text-sm font-medium text-amber-200/90">
          {isReturning
            ? `Welcome back! Continue as ${initialName} or enter a new name.`
            : 'Enter your name to step onto the classroom desk.'}
        </p>

        {/* Avatar badge */}
        <div className="mx-auto mt-4 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-[3px] border-amber-400 bg-sky-100 shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
          <StudentAvatar size={64} />
        </div>

        {/* Name Input */}
        <div className="mt-4 text-left">
          <label
            htmlFor="player-name-input"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-200"
          >
            <UserRound className="h-3.5 w-3.5 text-amber-300" />
            <span>Player Name</span>
          </label>
          <input
            id="player-name-input"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value.slice(0, 18));
              if (error) setError('');
            }}
            placeholder="Enter your player name"
            autoComplete="off"
            autoFocus
            maxLength={18}
            className={`w-full rounded-xl border-2 bg-[#0d121d] px-4 py-3 text-base font-bold text-white placeholder-slate-400 outline-none transition-colors shadow-inner ${
              error
                ? 'border-red-400 focus:border-red-300'
                : 'border-sky-400/55 focus:border-amber-300'
            }`}
          />
          {error ? (
            <p className="mt-1.5 text-xs font-semibold text-red-300" role="alert">
              {error}
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] text-slate-400">
              No password or phone number needed. Saved only on this device.
            </p>
          )}
        </div>

        {/* Large 3D-style CONTINUE Button */}
        <button
          type="submit"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-200/90 bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 py-3.5 font-display text-2xl font-extrabold tracking-wider text-white shadow-[0_6px_0_#064e3b,0_12px_24px_rgba(0,0,0,0.5)] transition-transform duration-150 hover:brightness-105 active:translate-y-[3px] active:shadow-[0_3px_0_#064e3b,0_6px_14px_rgba(0,0,0,0.45)] cursor-pointer"
        >
          <span>CONTINUE</span>
          <ArrowRight className="h-6 w-6 stroke-[3]" />
        </button>
      </form>
    </div>
  );
}
