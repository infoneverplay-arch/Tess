import { useEffect, useState } from 'react';

export const fmt = (ms: number | null | undefined) => {
  if (ms === null || ms === undefined) return '–';
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const Stars = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="stars" aria-label={`${n} of 5 difficulty`}>
      {'★'.repeat(n)}
      <span style={{ opacity: 0.3 }}>{'★'.repeat(5 - n)}</span>
    </span>
  ) : null;

export const useToast = () => {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2200);
    return () => clearTimeout(t);
  }, [msg]);
  return { toast: msg ? <div className="toast">{msg}</div> : null, show: setMsg };
};

export const storage = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
};

export const untilNextDaily = () => {
  const now = Date.now();
  const next = Math.ceil((now + 1) / 86_400_000) * 86_400_000 + 60_000;
  const s = Math.max(0, Math.floor((next - now) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export const Clapper = () => (
  <svg viewBox="0 0 120 90" width="96" height="72" aria-hidden>
    <rect x="10" y="34" width="100" height="50" rx="5" fill="#1d2232" stroke="#e9e3d6" strokeWidth="3" />
    <text x="60" y="66" textAnchor="middle" fill="#e9e3d6" fontSize="15" fontWeight="900" letterSpacing="3" fontFamily="system-ui">
      WRAP
    </text>
    <rect x="10" y="22" width="100" height="12" fill="#e9e3d6" />
    <g fill="#1d2232">
      <path d="M22 22 L32 22 L26 34 L16 34 Z" />
      <path d="M46 22 L56 22 L50 34 L40 34 Z" />
      <path d="M70 22 L80 22 L74 34 L64 34 Z" />
      <path d="M94 22 L104 22 L98 34 L88 34 Z" />
    </g>
    <g className="clap-arm">
      <rect x="10" y="8" width="100" height="12" fill="#e9e3d6" transform="rotate(0)" />
      <g fill="#1d2232">
        <path d="M18 8 L28 8 L34 20 L24 20 Z" />
        <path d="M42 8 L52 8 L58 20 L48 20 Z" />
        <path d="M66 8 L76 8 L82 20 L72 20 Z" />
        <path d="M90 8 L100 8 L106 20 L96 20 Z" />
      </g>
    </g>
  </svg>
);

/** Tiny icons used in How to play and the set builder. */
export const Icon = ({ kind }: { kind: string }) => {
  switch (kind) {
    case 'lamp':
      return (
        <svg viewBox="0 0 44 44">
          <path d="M22 22 L42 12 L42 32 Z" fill="#ffdf9a" opacity="0.25" />
          <rect x="4" y="13" width="16" height="18" rx="3" fill="#2b3142" stroke="#59627a" strokeWidth="1.5" />
          <circle cx="20" cy="22" r="6" fill="#ffe9b8" />
        </svg>
      );
    case 'board':
      return (
        <svg viewBox="0 0 44 44">
          <line x1="10" y1="34" x2="34" y2="10" stroke="#e6e9ef" strokeWidth="6" strokeLinecap="round" />
          <path d="M4 22 L22 22 L22 4" stroke="#ffdf9a" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'actor':
    case 'R':
    case 'B': {
      const c = kind === 'R' ? '#ff8a95' : kind === 'B' ? '#8cc4ff' : '#ffd27a';
      return (
        <svg viewBox="0 0 44 44">
          <circle cx="22" cy="22" r="18" fill={c} opacity="0.18" />
          <circle cx="22" cy="15" r="6" fill={c} />
          <path d="M11 33 Q12 22 22 22 Q32 22 33 33 Z" fill={c} />
          {kind !== 'actor' && <circle cx="22" cy="22" r="18" fill="none" stroke={kind === 'R' ? '#ff5d6c' : '#59a8ff'} strokeWidth="2" strokeDasharray="4 3" />}
        </svg>
      );
    }
    case 'flag':
      return (
        <svg viewBox="0 0 44 44">
          <rect x="6" y="6" width="32" height="32" rx="3" fill="#040507" stroke="#59627a" strokeWidth="2" />
          <path d="M11 38 L38 11 M6 27 L27 6 M20 38 L38 20" stroke="#262b3a" strokeWidth="2.5" />
          <circle cx="11" cy="11" r="2.2" fill="#8d93a5" />
        </svg>
      );
    case 'r':
    case 'b': {
      const c = kind === 'r' ? '#ff5d6c' : '#59a8ff';
      return (
        <svg viewBox="0 0 44 44">
          <rect x="10" y="10" width="24" height="24" rx="3" fill={c} fillOpacity="0.3" stroke={c} strokeWidth="2.5" />
        </svg>
      );
    }
    case 'erase':
      return (
        <svg viewBox="0 0 44 44">
          <path d="M14 14 L30 30 M30 14 L14 30" stroke="#8d93a5" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
};
