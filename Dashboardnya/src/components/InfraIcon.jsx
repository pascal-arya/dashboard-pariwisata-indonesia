import React from 'react';

export function getInfraCategory(keyOrName = '') {
  const s = keyOrName.toLowerCase();
  if (s.includes('nonbintang')) return 'nonstar';
  if (s.includes('hotel bintang')) return 'star_hotel';
  if (s.includes('klinik')) return 'clinic';
  if (s.includes('rumah sakit') || s.includes('rs umum') || s.includes('rs khusus')) return 'hospital';
  if (s.includes('puskesmas') || s.includes('posyandu')) return 'health_basic';
  if (s.includes('rumah makan') || s.includes('restoran') || s.includes('kuliner')) return 'food';
  if (s.includes('jalan')) return 'road';
  if (s.includes('kriminalitas') || s.includes('crime') || s.includes('keamanan')) return 'security';
  if (s.includes('sampah')) return 'waste';
  if (s.includes('odtw') || s.includes('wisata')) return 'odtw';
  return 'default';
}

export function renderInfraSvgPaths(cat) {
  switch (cat) {
    case 'star_hotel':
      return (
        <>
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M7.5 9h3M13.5 9h3M7.5 13.5h3M13.5 13.5h3M9.5 21v-3.5h5V21" />
        </>
      );
    case 'nonstar':
      return (
        <>
          <path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6" />
          <path d="M3 15h18M6 10V7h4v3M14 10V7h4v3" />
        </>
      );
    case 'clinic':
      return (
        <>
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M12 7.5v9M7.5 12h9" />
        </>
      );
    case 'hospital':
      return (
        <>
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M9 9v6M15 9v6M9 12h6" />
        </>
      );
    case 'health_basic':
      return <path d="M22 12h-4l-3 7-6-14-3 7H2" />;
    case 'food':
      return (
        <>
          <path d="M6 3v7a3 3 0 0 0 6 0V3M9 13v8" />
          <path d="M17 3v18M17 3c2 2 3 4.5 3 7h-3" />
        </>
      );
    case 'road':
      return (
        <>
          <path d="M5 20L8.5 4M19 20L15.5 4M12 6.5v3M12 12.5v3M12 18.5V20" />
        </>
      );
    case 'security':
      return (
        <>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M12 8v4M12 15.5h.01" />
        </>
      );
    case 'waste':
      return (
        <>
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        </>
      );
    case 'odtw':
      return <path d="M3 19l6-9 4.5 6 3-4L21 19H3z" />;
    default:
      return <circle cx="12" cy="12" r="7" />;
  }
}

export default function InfraIcon({ nameOrKey, size = 15, color = 'currentColor', strokeWidth = 1.9 }) {
  const cat = getInfraCategory(nameOrKey);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {renderInfraSvgPaths(cat)}
    </svg>
  );
}
