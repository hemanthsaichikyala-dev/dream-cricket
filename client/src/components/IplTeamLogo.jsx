import React from 'react';
import { findIplTeam } from '../lib/iplTeams.js';

// Original, minimalist geometric SVG crests (NOT copyrighted official IPL logos)
export function IplTeamLogo({ team, size = 'md', className = '' }) {
  const info = typeof team === 'string' ? findIplTeam(team) : team;
  const code = info?.code || String(team || 'IPL').slice(0, 3).toUpperCase();
  const primary = info?.primary || '#059669';
  const secondary = info?.secondary || '#064e3b';
  const accent = info?.accent || '#d1fae5';

  const dims =
    size === 'xs'
      ? 'w-5 h-5'
      : size === 'sm'
      ? 'w-7 h-7'
      : size === 'lg'
      ? 'w-12 h-12'
      : size === 'xl'
      ? 'w-16 h-16'
      : 'w-9 h-9';

  const fontSize = code.length >= 4 ? 10 : 12.5;
  const gradId = `crest-${code}`;

  return (
    <svg
      viewBox="0 0 40 40"
      className={`${dims} shrink-0 select-none ${className}`}
      role="img"
      aria-label={info?.name || code}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={primary} />
          <stop offset="100%" stopColor={secondary} />
        </linearGradient>
      </defs>
      {/* Shield crest */}
      <path
        d="M20 2 L35 7.5 V19.5 C35 29.2 28.2 35.1 20 38 C11.8 35.1 5 29.2 5 19.5 V7.5 Z"
        fill={`url(#${gradId})`}
        stroke={accent}
        strokeWidth="1.8"
      />
      {/* Subtle diagonal sash */}
      <path
        d="M8.5 11.5 L31.5 24.5 L29 29 L7 16 Z"
        fill={accent}
        fillOpacity="0.16"
      />
      {/* Inner crown/seam line */}
      <path
        d="M14 7.5 H26"
        stroke={accent}
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
      {/* Team initials */}
      <text
        x="20"
        y="24"
        textAnchor="middle"
        fill="#ffffff"
        fontSize={fontSize}
        fontWeight="800"
        fontFamily="Inter, system-ui, sans-serif"
        letterSpacing="0.3"
      >
        {code}
      </text>
    </svg>
  );
}

