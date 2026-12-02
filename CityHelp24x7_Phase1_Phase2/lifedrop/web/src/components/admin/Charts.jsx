import React, { useState } from 'react';

/**
 * Small single-series charts for the admin dashboard.
 * One hue (blue 500, validated) for magnitude; red is kept for SOS/alerts.
 * Every value is also reachable without hover via the "Show as table" toggle.
 */
const BAR = '#2370cd';
const GRID = '#e7e7e7';
const AXIS = '#c2c2c2';
const INK2 = '#666666';

const shortDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const niceMax = (v) => {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = Math.ceil(v / p);
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

/** Daily bars. data: [{date, value}] */
export function DailyBars({ title, data, unit = '' }) {
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const W = 640;
  const H = 180;
  const pad = { l: 32, r: 8, t: 10, b: 24 };
  const max = niceMax(Math.max(1, ...data.map((d) => d.value)));
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const slot = iw / Math.max(1, data.length);
  const bw = Math.max(2, Math.min(18, slot - 2));
  const y = (v) => pad.t + ih - (v / max) * ih;
  const ticks = [0, max / 2, max];
  const labelEvery = Math.ceil(data.length / 6);
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <figure className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-5">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold text-slate-800">{title}</span>
        <span className="text-xs text-slate-500">
          <span className="font-bold text-slate-800 tabular-nums">{total}</span> in {data.length} days
        </span>
      </figcaption>

      {table ? (
        <div className="mt-3 max-h-56 overflow-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500"><th className="py-1">Date</th><th className="py-1 text-right">{title}</th></tr></thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.date} className="border-t border-slate-100">
                  <td className="py-1">{shortDate(d.date)}</td>
                  <td className="py-1 text-right tabular-nums">{d.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative mt-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`${title}, ${total} in ${data.length} days`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth="1" />
                <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill={INK2}>{t}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = pad.l + i * slot + (slot - bw) / 2;
              const h = Math.max(d.value > 0 ? 2 : 0, pad.t + ih - y(d.value));
              const r = Math.min(4, bw / 2, h);
              return (
                <g key={d.date}>
                  {h > 0 && (
                    <path
                      d={`M${x},${pad.t + ih} V${pad.t + ih - h + r} Q${x},${pad.t + ih - h} ${x + r},${pad.t + ih - h} H${x + bw - r} Q${x + bw},${pad.t + ih - h} ${x + bw},${pad.t + ih - h + r} V${pad.t + ih} Z`}
                      fill={BAR}
                      opacity={hover === null || hover === i ? 1 : 0.45}
                    />
                  )}
                  {i % labelEvery === 0 && (
                    <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize="10" fill={INK2}>{shortDate(d.date)}</text>
                  )}
                  {/* hit target wider than the bar */}
                  <rect
                    x={pad.l + i * slot} y={pad.t} width={slot} height={ih} fill="transparent"
                    tabIndex={0}
                    aria-label={`${shortDate(d.date)}: ${d.value}${unit}`}
                    onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                  />
                </g>
              );
            })}
          </svg>
          {hover !== null && data[hover] && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow"
              style={{ left: `${((pad.l + hover * slot + slot / 2) / W) * 100}%`, top: 0 }}
            >
              <strong className="tabular-nums">{data[hover].value}{unit}</strong>
              <span className="ml-1.5 text-slate-300">{shortDate(data[hover].date)}</span>
            </div>
          )}
        </div>
      )}
      <button type="button" onClick={() => setTable((t) => !t)} className="mt-2 text-xs font-semibold text-slate-500 hover:text-slate-800">
        {table ? 'Show as chart' : 'Show as table'}
      </button>
    </figure>
  );
}

/** Ranked horizontal bars. rows: [{label, value, note?}] */
export function RankBars({ title, rows, empty = 'No data yet.' }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <figure className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-5">
      <figcaption className="text-sm font-bold text-slate-800">{title}</figcaption>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3 text-sm" title={`${r.label}: ${r.value}`}>
              <span className="truncate font-semibold text-slate-700">{r.label}</span>
              <span className="h-2.5 rounded-r bg-slate-100">
                <span className="block h-full rounded-r" style={{ width: `${(r.value / max) * 100}%`, background: BAR }} />
              </span>
              <span className="tabular-nums font-bold text-slate-800">
                {r.value}
                {r.note && <span className="ml-2 text-xs font-semibold text-slate-500">{r.note}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
