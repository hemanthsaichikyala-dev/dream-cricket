import React, { useEffect, useState } from 'react';
import { Award } from 'lucide-react';

function CricketBallSvg({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" className={`w-3.5 h-3.5 ${className}`} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#dc2626" />
      <path d="M5.5 7.5 Q12 12 18.5 16.5" stroke="#fef2f2" strokeWidth="1.4" strokeDasharray="2 1.6" fill="none" />
      <circle cx="9" cy="8" r="2" fill="#ffffff" fillOpacity="0.22" />
    </svg>
  );
}

export function SixAnimation() {
  return (
    <div className="relative w-24 h-8 overflow-visible pointer-events-none shrink-0" aria-hidden="true">
      {/* Subtle trajectory arc */}
      <svg viewBox="0 0 96 32" className="w-full h-full opacity-35">
        <path
          d="M 4 28 Q 48 -4 90 12"
          stroke="#10b981"
          strokeWidth="1.5"
          strokeDasharray="3 3"
          fill="none"
        />
      </svg>
      {/* Travelling cricket ball */}
      <div className="absolute left-0 bottom-0 anim-six-ball">
        <CricketBallSvg />
      </div>
      {/* Boundary celebration ripple */}
      <span className="absolute right-0.5 top-2 w-4 h-4 rounded-full border border-emerald-500/80 anim-boundary-ripple" />
      {/* Subtle boundary sparks */}
      <span
        className="absolute right-1 top-2.5 w-1.5 h-1.5 rounded-full bg-emerald-400 anim-particle"
        style={{ '--tx': '8px', '--ty': '-12px' }}
      />
      <span
        className="absolute right-1 top-2.5 w-1 h-1 rounded-full bg-emerald-300 anim-particle"
        style={{ '--tx': '-6px', '--ty': '-10px' }}
      />
    </div>
  );
}

export function FourAnimation() {
  return (
    <div className="relative w-24 h-5 overflow-hidden pointer-events-none shrink-0" aria-hidden="true">
      {/* Pitch/boundary turf line */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-emerald-500/25 rounded-full" />
      <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-3.5 bg-emerald-500/70 rounded-full" />
      <div className="absolute left-0 top-1/2 -translate-y-1/2 anim-four-ball">
        <CricketBallSvg />
      </div>
    </div>
  );
}

export function WicketStumpsAnimation() {
  return (
    <svg viewBox="0 0 28 28" className="w-7 h-7 shrink-0 pointer-events-none" aria-hidden="true">
      {/* Bails */}
      <rect x="6" y="4" width="7" height="2" rx="1" fill="#dc2626" className="anim-bail-left" />
      <rect x="15" y="4" width="7" height="2" rx="1" fill="#dc2626" className="anim-bail-right" />
      {/* Stumps */}
      <rect x="6" y="7" width="2.6" height="19" rx="1" fill="#d97706" className="anim-stump-left" />
      <rect x="12.7" y="7" width="2.6" height="19" rx="1" fill="#b45309" className="anim-stump-mid" />
      <rect x="19.4" y="7" width="2.6" height="19" rx="1" fill="#d97706" className="anim-stump-right" />
      {/* Ground line */}
      <line x1="3" y1="26" x2="25" y2="26" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function MilestoneCounter({ target, suffix = '', isMajor = false }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setValue(target);
      return;
    }
    const start = performance.now();
    const duration = 550;
    let rafId;
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target]);

  return (
    <span className="relative inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
      <Award className="w-3 h-3" />
      <span className="font-mono tabular-nums">
        {value}
        {suffix}
      </span>
      {isMajor && (
        <>
          <span
            className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 anim-particle pointer-events-none"
            style={{ '--tx': '10px', '--ty': '-10px' }}
          />
          <span
            className="absolute -top-0.5 -left-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400 anim-particle pointer-events-none"
            style={{ '--tx': '-10px', '--ty': '-12px' }}
          />
          <span
            className="absolute bottom-0 right-0 w-1 h-1 rounded-full bg-amber-300 anim-particle pointer-events-none"
            style={{ '--tx': '12px', '--ty': '6px' }}
          />
        </>
      )}
    </span>
  );
}

const CONFETTI_PIECES = [
  { left: '8%', color: '#10b981', delay: '0s', rotate: 18 },
  { left: '16%', color: '#f59e0b', delay: '0.15s', rotate: -24 },
  { left: '24%', color: '#3b82f6', delay: '0.05s', rotate: 35 },
  { left: '34%', color: '#10b981', delay: '0.25s', rotate: -15 },
  { left: '46%', color: '#f59e0b', delay: '0.1s', rotate: 28 },
  { left: '54%', color: '#ef4444', delay: '0.3s', rotate: -32 },
  { left: '65%', color: '#10b981', delay: '0.18s', rotate: 22 },
  { left: '74%', color: '#f59e0b', delay: '0.08s', rotate: -18 },
  { left: '83%', color: '#3b82f6', delay: '0.22s', rotate: 40 },
  { left: '92%', color: '#10b981', delay: '0.12s', rotate: -28 },
];

export function FinalConfetti() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none rounded-xl" aria-hidden="true">
      {CONFETTI_PIECES.map((piece, idx) => (
        <span
          key={idx}
          className="absolute top-0 w-1.5 h-2.5 rounded-[1px] anim-confetti"
          style={{
            left: piece.left,
            backgroundColor: piece.color,
            animationDelay: piece.delay,
            transform: `rotate(${piece.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}

