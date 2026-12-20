import type { PenSpec } from '../types/game';

export function PenBattleLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 112"
      className={className}
      aria-label="Pen Battle 3D"
      role="img"
    >
      <defs>
        <linearGradient id="pbGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff4a8" />
          <stop offset="48%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="pbBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="50%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
        <linearGradient id="pbSwoosh" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ef4444" stopOpacity="0" />
          <stop offset="30%" stopColor="#ef4444" />
          <stop offset="70%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
      </defs>

      {/* Dynamic diagonal battle slash behind logo */}
      <polygon points="18,74 338,48 344,58 14,82" fill="url(#pbSwoosh)" opacity="0.92" />
      <polygon points="46,84 316,66 312,73 42,91" fill="#3b82f6" opacity="0.72" />

      {/* Little Golden Crown on Top */}
      <g transform="translate(160, 4) rotate(-5)">
        <path
          d="M4,22 L2,7 L12,14 L20,2 L28,14 L38,7 L36,22 Z"
          fill="url(#pbGold)"
          stroke="#451a03"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="17" r="2.2" fill="#ef4444" />
      </g>

      {/* PEN BATTLE */}
      <g transform="translate(180, 61) rotate(-5)">
        <text
          textAnchor="middle"
          className="font-display"
          fontSize="49"
          fontWeight="800"
          fontStyle="italic"
          letterSpacing="1.5"
          fill="#1b120c"
          stroke="#1b120c"
          strokeWidth="10"
          strokeLinejoin="round"
        >
          PEN BATTLE
        </text>
        <text
          textAnchor="middle"
          className="font-display"
          fontSize="49"
          fontWeight="800"
          fontStyle="italic"
          letterSpacing="1.5"
          fill="url(#pbGold)"
          stroke="#5c2800"
          strokeWidth="1.6"
        >
          PEN BATTLE
        </text>
      </g>

      {/* 3D Badge */}
      <g transform="translate(184, 102) rotate(-5)">
        <text
          textAnchor="middle"
          className="font-display"
          fontSize="42"
          fontWeight="800"
          fontStyle="italic"
          letterSpacing="2"
          fill="#0f172a"
          stroke="#0f172a"
          strokeWidth="9"
          strokeLinejoin="round"
        >
          3D
        </text>
        <text
          textAnchor="middle"
          className="font-display"
          fontSize="42"
          fontWeight="800"
          fontStyle="italic"
          letterSpacing="2"
          fill="url(#pbBlue)"
          stroke="#e0f2fe"
          strokeWidth="1.2"
        >
          3D
        </text>
      </g>
    </svg>
  );
}

export function StudentAvatar({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="avBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="100%" stopColor="#e0e7ff" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill="url(#avBg)" />
      {/* Uniform Shirt */}
      <path d="M12,64 C14,50 22,45 32,45 C42,45 50,50 52,64 Z" fill="#f8fafc" />
      <path d="M25,45 L32,54 L39,45" fill="none" stroke="#cbd5e1" strokeWidth="2.2" />
      {/* Neck */}
      <rect x="27" y="38" width="10" height="10" rx="3" fill="#c98e65" />
      {/* Face */}
      <ellipse cx="32" cy="30" rx="13" ry="15" fill="#d49b72" />
      {/* Ears */}
      <ellipse cx="18.5" cy="30" rx="2.5" ry="4" fill="#c98e65" />
      <ellipse cx="45.5" cy="30" rx="2.5" ry="4" fill="#c98e65" />
      {/* Wavy black schoolboy hair */}
      <path
        d="M18,28 C16,15 24,10 34,11 C43,12 48,18 46,29 C44,22 40,19 36,20 C31,17 25,21 20,25 Z"
        fill="#1a1412"
      />
      <path d="M21,17 C26,11 38,11 43,18 C39,14 31,14 25,18 Z" fill="#2b211d" />
      {/* Eyes & Brows */}
      <ellipse cx="26.5" cy="29.5" rx="2.1" ry="1.8" fill="#1b1410" />
      <ellipse cx="37.5" cy="29.5" rx="2.1" ry="1.8" fill="#1b1410" />
      <circle cx="27" cy="28.8" r="0.7" fill="#ffffff" />
      <circle cx="38" cy="28.8" r="0.7" fill="#ffffff" />
      <path d="M23.5,26 Q26.5,24.5 29.5,26" fill="none" stroke="#1c1512" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M34.5,26 Q37.5,24.5 40.5,26" fill="none" stroke="#1c1512" strokeWidth="1.6" strokeLinecap="round" />
      {/* Smile */}
      <path d="M27,36.5 Q32,40 37,36.5" fill="none" stroke="#7c3e32" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function CoinIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
      <circle cx="16" cy="16" r="10.5" fill="#fde047" />
      <text
        x="16"
        y="21"
        textAnchor="middle"
        fontSize="14"
        fontWeight="900"
        fill="#92400e"
        fontFamily="Outfit, sans-serif"
      >
        $
      </text>
    </svg>
  );
}

export function CrownIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 24" aria-hidden="true">
      <path
        d="M3,19 L2,6 L9,12 L14,3 L19,12 L26,6 L25,19 Z"
        fill="#facc15"
        stroke="#78350f"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <rect x="4" y="19" width="20" height="3" rx="1" fill="#d97706" />
    </svg>
  );
}

export function GiftIcon({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect x="7" y="16" width="26" height="19" rx="3" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
      <rect x="5" y="11" width="30" height="7" rx="2" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
      <rect x="17" y="11" width="6" height="24" fill="#facc15" />
      <path d="M20,11 C15,4 9,6 11,11 Z" fill="#fde047" stroke="#b45309" strokeWidth="1.4" />
      <path d="M20,11 C25,4 31,6 29,11 Z" fill="#fde047" stroke="#b45309" strokeWidth="1.4" />
    </svg>
  );
}

export function DragonEggIcon({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 44" aria-hidden="true">
      <defs>
        <radialGradient id="eggGrad" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#f5d0fe" />
          <stop offset="45%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#581c87" />
        </radialGradient>
      </defs>
      <path
        d="M20,4 C10,4 6,19 6,28 C6,36 12,41 20,41 C28,41 34,36 34,28 C34,19 30,4 20,4 Z"
        fill="url(#eggGrad)"
        stroke="#fef08a"
        strokeWidth="2"
      />
      <ellipse cx="15" cy="19" rx="3.2" ry="4.5" fill="#facc15" opacity="0.88" transform="rotate(-12 15 19)" />
      <circle cx="25" cy="25" r="3.4" fill="#facc15" opacity="0.85" />
      <circle cx="16" cy="32" r="2.6" fill="#fde68a" opacity="0.72" />
    </svg>
  );
}

export function BlueDragonIcon({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path
        d="M11,10 L18,3 L19,12 L28,7 L25,15 L35,17 L27,24 L31,32 L21,30 L14,36 L12,26 L6,24 L11,17 Z"
        fill="#2563eb"
        stroke="#93c5fd"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M16,18 L24,18 L21,23 Z" fill="#fef08a" />
      <circle cx="21" cy="19.5" r="1.4" fill="#0f172a" />
    </svg>
  );
}

export function ShopAwningIcon({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect x="6" y="16" width="28" height="19" rx="2" fill="#e2e8f0" stroke="#7c2d12" strokeWidth="2" />
      <rect x="10" y="21" width="9" height="9" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.4" />
      <rect x="22" y="21" width="8" height="14" fill="#92400e" />
      <path d="M3,17 L8,7 L32,7 L37,17 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12,7 L10,17 L16,17 L17,7 Z" fill="#f8fafc" />
      <path d="M24,7 L25,17 L31,17 L29,7 Z" fill="#f8fafc" />
    </svg>
  );
}

export function FireDragonIcon({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path
        d="M11,10 L17,3 L19,11 L29,8 L25,16 L34,19 L25,25 L29,34 L19,31 L12,36 L11,26 L5,23 L12,17 Z"
        fill="#ef4444"
        stroke="#fde047"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M17,17 L24,18 L21,23 Z" fill="#fef08a" />
      <circle cx="21" cy="19.5" r="1.4" fill="#7c2d12" />
    </svg>
  );
}

export function DragBackIcon({ size = 58 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      {/* Subtle swipe arrows */}
      <path d="M32,12 L32,26 M26,18 L32,12 L38,18" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32,52 L32,38" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2.5" strokeLinecap="round" />
      {/* Tap circle */}
      <circle cx="32" cy="30" r="10" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2.4" />
      {/* Stylized hand cursor */}
      <path
        d="M30,28 L30,44 C30,46 31,48 33,49 L41,51 C44,51 46,48 46,45 L46,39 C46,37 44,36 42,36 L35,36 L35,28 C35,25 30,25 30,28 Z"
        fill="#fbd1b3"
        stroke="#5c3317"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Crisp horizontal SVG preview of any of the 12 pens from Image 2 */
export function PenPreviewSvg({ pen }: { pen: PenSpec }) {
  return (
    <svg viewBox="0 0 180 42" className="w-full h-10" aria-label={pen.name}>
      {/* Barrel */}
      <rect
        x="38"
        y="14"
        width="88"
        height="14"
        rx="4"
        fill={pen.bodyColor}
        opacity={pen.transparentBody ? 0.72 : 1}
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="1"
      />
      {/* Inner ink tube if transparent */}
      {pen.transparentBody && pen.inkColor && (
        <rect x="34" y="19" width="96" height="4" rx="2" fill={pen.inkColor} />
      )}
      {/* Grip */}
      <rect x="116" y="13.5" width="24" height="15" rx="3" fill={pen.gripColor} />
      {/* Nose cone */}
      <polygon points="140,14 166,21 140,28" fill={pen.tipColor} />
      <circle cx="166" cy="21" r="2" fill="#e2e8f0" />
      {/* Cap */}
      <rect x="14" y="12.5" width="38" height="17" rx="5" fill={pen.capColor} />
      {/* Pocket Clip */}
      <rect x="18" y="9" width="28" height="4" rx="2" fill={pen.clipColor} />
      {/* Center accent ring */}
      <rect x="51" y="12.5" width="5" height="17" fill={pen.accentColor} />
      {/* Special decorations */}
      {pen.style === 'cello' && (
        <text x="84" y="24.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#ffffff" fontFamily="sans-serif">
          cello
        </text>
      )}
      {pen.style === 'superman' && (
        <polygon points="82,15 92,21 82,27 72,21" fill="#facc15" stroke="#dc2626" strokeWidth="1.5" />
      )}
      {pen.style === 'spider' && (
        <g>
          <ellipse cx="32" cy="18.5" rx="4" ry="2.2" fill="#fff" stroke="#111" strokeWidth="0.9" />
          <ellipse cx="32" cy="23.5" rx="4" ry="2.2" fill="#fff" stroke="#111" strokeWidth="0.9" />
        </g>
      )}
      {pen.style === 'lambo' && (
        <polygon points="44,16 50,18 48,25 44,27 40,25 38,18" fill="#eab308" stroke="#111" strokeWidth="0.8" />
      )}
      {pen.style === 'nike' && (
        <path d="M74,23 Q80,26 98,17" fill="none" stroke="#111827" strokeWidth="2.8" strokeLinecap="round" />
      )}
      {pen.topper === 'bunny' && (
        <g>
          <circle cx="14" cy="21" r="8" fill="#ffffff" />
          <ellipse cx="7" cy="16" rx="6" ry="2.4" fill="#ffffff" />
          <ellipse cx="7" cy="26" rx="6" ry="2.4" fill="#ffffff" />
          <ellipse cx="7" cy="16" rx="4" ry="1.2" fill="#f9a8d4" />
          <ellipse cx="7" cy="26" rx="4" ry="1.2" fill="#f9a8d4" />
          <circle cx="15" cy="19" r="1" fill="#18181b" />
          <circle cx="15" cy="23" r="1" fill="#18181b" />
        </g>
      )}
      {pen.topper === 'crown' && (
        <path d="M16,13 L8,11 L11,17 L5,21 L11,25 L8,31 L16,29 Z" fill="#facc15" stroke="#92400e" strokeWidth="1.2" />
      )}
    </svg>
  );
}
