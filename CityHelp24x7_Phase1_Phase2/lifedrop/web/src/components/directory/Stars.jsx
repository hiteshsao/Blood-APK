import React from 'react';
import { Star } from 'lucide-react';

/** Read-only stars, or clickable ones when onChange is given. */
export function Stars({ value = 0, size = 'w-4 h-4', onChange }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= Math.round(value);
        const icon = <Star className={`${size} ${on ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />;
        return onChange ? (
          <button key={n} type="button" onClick={() => onChange(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`} className="p-0.5 hover:scale-110 transition-transform">
            {icon}
          </button>
        ) : <span key={n}>{icon}</span>;
      })}
    </span>
  );
}

/** Green "4.5 ★ (12)" chip, or nothing when the business has no ratings yet. */
export function RatingBadge({ l, className = '' }) {
  if (!l?.ratingCount) return null;
  return (
    <span className={`inline-flex items-center gap-1 bg-emerald-600 text-white text-xs font-extrabold rounded-md px-1.5 py-0.5 ${className}`}>
      {Number(l.rating).toFixed(1)} <Star className="w-3 h-3 fill-white" />
      <span className="font-semibold opacity-90">({l.ratingCount})</span>
    </span>
  );
}

/** Instagram glyph (lucide no longer ships brand icons). */
export function InstagramIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
