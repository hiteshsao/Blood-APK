import React, { useEffect, useState } from 'react';
import { Droplet, Wrench, BookOpen } from 'lucide-react';

const KEY = 'mycityzone_intro_seen';
const CHIPS = [
  { icon: Droplet, label: 'Blood', cls: 'text-red-600' },
  { icon: Wrench, label: 'Services', cls: 'text-brand-700' },
  { icon: BookOpen, label: 'Directory', cls: 'text-[#003131]' },
];

/**
 * Opening animation with the City Ads Solution / MYCITYZONES logo, once per browser session (~1.7 s):
 * the round emblem spins in at the centre, then slides left while the banner unrolls behind it.
 * Tap anywhere to skip.
 */
export default function IntroSplash() {
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem(KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!show) return undefined;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
    const t = setTimeout(() => setShow(false), 1750);
    return () => clearTimeout(t);
  }, [show]);

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center animate-intro-out overflow-hidden"
      onClick={() => setShow(false)}
      role="presentation"
    >
      <div className="absolute -top-32 -right-28 w-96 h-96 rounded-full bg-[#003131]/5" />
      <div className="absolute -bottom-28 -left-24 w-80 h-80 rounded-full bg-red-600/5" />

      {/* Logo: banner unrolls behind the spinning emblem */}
      <div className="relative w-[min(88vw,560px)] animate-logo-slide">
        <img
          src="/brand-logo.png"
          alt="City Ads Solution - MYCITYZONES"
          className="block w-full h-auto animate-unroll"
          draggable="false"
        />
        <div className="absolute left-0 top-0 h-full aspect-square flex items-center justify-center">
          <span className="absolute inset-0 rounded-full border-2 border-brand-600 animate-ring-pulse" />
          <span className="absolute inset-0 rounded-full border-2 border-brand-600 animate-ring-pulse" style={{ animationDelay: '0.4s' }} />
          <img src="/brand-emblem.png" alt="" className="relative w-full h-full animate-spin-pop" draggable="false" />
        </div>
      </div>

      <p className="text-[#003131] mt-6 font-semibold animate-fade-up" style={{ animationDelay: '0.75s' }}>
        Your city. Every help. One app.
      </p>

      <div className="flex gap-6 mt-8">
        {CHIPS.map((c, i) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="flex flex-col items-center animate-pop-in" style={{ animationDelay: `${800 + i * 60}ms` }}>
              <span className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center">
                <Icon className={`w-5 h-5 ${c.cls}`} />
              </span>
              <span className="text-xs font-semibold text-[#003131] mt-1.5">{c.label}</span>
            </div>
          );
        })}
      </div>

      <p className="absolute bottom-10 text-xs tracking-wide text-slate-500 animate-fade-up" style={{ animationDelay: '0.85s' }}>
        Raigarh, Chhattisgarh
      </p>
    </div>
  );
}
