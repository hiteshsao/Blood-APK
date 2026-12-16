import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, Megaphone, Phone, RefreshCw, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import axiosInstance from '../../api/axiosInstance';
import { useToast } from '../../context/ToastContext';
import { DailyBars, RankBars } from './Charts';

const errMsg = (e, f) => e?.response?.data?.message || f;
const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const ago = (min) => (min == null ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`);

function Stat({ label, value, hint }) {
  return (
    <div className="h-full bg-white rounded-2xl border border-slate-100 shadow-card-soft p-4 sm:p-5">
      <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="text-2xl sm:text-3xl font-extrabold mt-1 text-slate-900 tabular-nums">{value ?? '-'}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/** CSV download (needs the auth header, so it goes through axios as a blob). */
export function ExportButtons() {
  const { toast } = useToast();
  const [busy, setBusy] = useState(null);
  const download = async (kind) => {
    setBusy(kind);
    try {
      const res = await axiosInstance.get(`/api/admin/export/${kind}.csv`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mycityzone-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(errMsg(e, 'Could not download the file.'));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Download Excel (CSV)</span>
      {[['users', 'Users'], ['requests', 'Blood requests'], ['businesses', 'Businesses']].map(([k, l]) => (
        <button
          key={k}
          type="button"
          disabled={busy === k}
          onClick={() => download(k)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <Download className="h-4 w-4" /> {l}
        </button>
      ))}
    </div>
  );
}

/** Charts and key numbers for a chosen period. */
export function Insights() {
  const [days, setDays] = useState(30);
  const [d, setD] = useState(null);
  useEffect(() => {
    setD(null);
    axiosInstance.get('/api/admin/insights', { params: { days } }).then((r) => setD(r.data?.data)).catch(() => setD({}));
  }, [days]);

  const t = d?.totals || {};
  const series = d?.series || [];
  return (
    <section className="space-y-4" aria-label="Insights">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-900">Last {days} days</h2>
        <div className="inline-flex rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Period">
          {[7, 30, 90].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={days === n}
              onClick={() => setDays(n)}
              className={`rounded-lg px-3 py-1.5 text-sm font-bold ${days === n ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
            >
              {n} days
            </button>
          ))}
        </div>
      </div>

      {!d ? (
        <div className="py-12 text-center text-slate-400 font-semibold">Loading...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat label="New sign-ups" value={t.signups} />
            <Stat label="Blood requests" value={t.requests} hint={t.sos ? `${t.sos} were SOS` : undefined} />
            <Stat label="Got a donor" value={t.helpedPercent == null ? '-' : `${t.helpedPercent}%`} hint={`${t.helped ?? 0} request(s) accepted or completed`} />
            <Stat label="Typical time to accept" value={t.medianAcceptMinutes == null ? '-' : ago(t.medianAcceptMinutes)} hint="Median, request to donor accept" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <DailyBars title="Blood requests per day" data={series.map((s) => ({ date: s.date, value: s.requests }))} />
            <DailyBars title="New sign-ups per day" data={series.map((s) => ({ date: s.date, value: s.users }))} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <RankBars
              title="Ready donors by blood group"
              rows={(d.byBloodGroup || []).map((g) => ({
                label: g.group,
                value: g.donors,
                note: g.openRequests ? `${g.openRequests} open request(s)` : undefined,
              }))}
            />
            <RankBars
              title="Areas asking for blood most"
              rows={(d.topMohallas || []).map((m) => ({ label: m.name, value: m.requests }))}
              empty="No requests in this period."
            />
          </div>
        </>
      )}
    </section>
  );
}

/** Open SOS alerts, refreshed every 30 s. */
export function LiveSos() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rows, setRows] = useState(null);
  const [at, setAt] = useState(null);
  const [closingId, setClosingId] = useState(null);
  const load = useCallback(() => {
    axiosInstance
      .get('/api/admin/sos/live')
      .then((r) => { setRows(r.data?.data || []); setAt(new Date()); })
      .catch(() => setRows((x) => x || []));
  }, []);
  useEffect(() => {
    load();
    const run = () => document.visibilityState === 'visible' && load();
    const id = setInterval(run, 10000);
    document.addEventListener('visibilitychange', run);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', run);
    };
  }, [load]);

  const closeSos = async (r) => {
    if (!window.confirm(`Close SOS #${r.id} for ${r.patientName}? Use this when it is fake, solved or no longer needed.`)) return;
    setClosingId(r.id);
    try {
      await axiosInstance.put(`/api/admin/blood-requests/${r.id}/close`);
      toast.success('SOS closed');
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Could not close the SOS');
    } finally {
      setClosingId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          Open SOS alerts. Refreshes every 10 seconds{at ? `, last at ${at.toLocaleTimeString('en-IN')}` : ''}.
        </p>
        <button type="button" onClick={load} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>
      {!rows ? (
        <div className="py-12 text-center text-slate-400 font-semibold">Loading...</div>
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center text-slate-500">No open SOS right now.</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((r) => {
            const waiting = r.status === 'PENDING';
            const stuck = waiting && (r.alerted === 0 || r.minutesOpen >= 30);
            return (
              <article key={r.id} className={`bg-white rounded-2xl border p-5 shadow-card-soft ${stuck ? 'border-red-300' : 'border-slate-100'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-lg font-black text-red-700">{r.bloodGroup || '?'}</span>
                    <div>
                      <p className="font-bold text-slate-900">
                        {r.patientName} <span className="text-xs font-semibold text-slate-400">#{r.id}</span>
                        {user?.id != null && r.requesterId === user.id && (
                          <span className="ml-1.5 inline-block whitespace-nowrap rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white align-middle">YOUR SOS</span>
                        )}
                      </p>
                      <p className="text-sm text-slate-500">{[r.hospital, r.mohalla].filter(Boolean).join(', ') || 'Raigarh'}</p>
                    </div>
                  </div>
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${waiting ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                    {waiting ? 'Waiting for donor' : 'Donor accepted'}
                  </span>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-slate-50 p-2"><dt className="text-[11px] text-slate-500">Open for</dt><dd className="font-bold text-slate-800">{ago(r.minutesOpen)}</dd></div>
                  <div className="rounded-xl bg-slate-50 p-2"><dt className="text-[11px] text-slate-500">Donors alerted</dt><dd className="font-bold text-slate-800 tabular-nums">{r.alerted}</dd></div>
                  <div className="rounded-xl bg-slate-50 p-2"><dt className="text-[11px] text-slate-500">Declined</dt><dd className="font-bold text-slate-800 tabular-nums">{r.declined}</dd></div>
                </dl>
                {stuck && (
                  <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-red-700">
                    <AlertTriangle className="h-4 w-4" />
                    {r.alerted === 0 ? 'No matching donor was found nearby.' : 'No donor has accepted in 30 minutes.'} Consider a broadcast to this blood group.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {r.requesterPhone && (
                    <a href={`tel:${r.requesterPhone}`} className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-900">
                      <Phone className="h-3.5 w-3.5" /> Family: {r.requesterName} ({r.requesterPhone})
                    </a>
                  )}
                  {r.donorPhone && (
                    <a href={`tel:${r.donorPhone}`} className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <Phone className="h-3.5 w-3.5" /> Donor: {r.donorName} ({r.donorPhone})
                    </a>
                  )}
                </div>
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => closeSos(r)}
                    disabled={closingId === r.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> {closingId === r.id ? 'Closing...' : 'Close SOS'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

const GROUPS = ['A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE'];
const groupLabel = (g) => g.replace('_POSITIVE', '+').replace('_NEGATIVE', '-');

/** Announcement to everyone, all donors, or one blood group. Preview count, then confirm. */
export function Broadcast() {
  const { toast } = useToast();
  const [form, setForm] = useState({ title: '', body: '', audience: 'DONORS', bloodGroup: 'O_POSITIVE' });
  const [reach, setReach] = useState(null);
  const [busy, setBusy] = useState(false);
  const payload = () => ({
    title: form.title.trim(),
    body: form.body.trim(),
    audience: form.audience,
    bloodGroup: form.audience === 'GROUP' ? form.bloodGroup : null,
  });

  useEffect(() => {
    const t = setTimeout(() => {
      axiosInstance.post('/api/admin/broadcast/preview', { ...payload(), title: 'x', body: 'x' })
        .then((r) => setReach(r.data?.data)).catch(() => setReach(null));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.audience, form.bloodGroup]);

  const send = async (e) => {
    e.preventDefault();
    const p = payload();
    if (!p.title || !p.body) { toast.error('Write a title and a message.'); return; }
    if (!window.confirm(`Send "${p.title}" to ${reach?.people ?? 'these'} people? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const r = await axiosInstance.post('/api/admin/broadcast', p);
      const d = r.data?.data || {};
      toast.success(`Sent to ${d.people} people (${d.phones} phone notifications).`);
      setForm((f) => ({ ...f, title: '', body: '' }));
    } catch (err) {
      toast.error(errMsg(err, 'Could not send the broadcast.'));
    } finally {
      setBusy(false);
    }
  };

  const input = 'w-full rounded-xl border border-slate-200 px-3.5 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100';
  return (
    <form onSubmit={send} className="max-w-2xl bg-white rounded-2xl border border-slate-100 shadow-card-soft p-6 space-y-4">
      <p className="text-sm text-slate-500">
        Use for blood camps, urgent appeals for a rare group, or app news. People get it in their notifications, and as a phone alert if the app is installed.
      </p>
      <fieldset>
        <legend className="mb-2 text-sm font-bold text-slate-700">Send to</legend>
        <div className="flex flex-wrap gap-2">
          {[['ALL', 'Everyone'], ['DONORS', 'All donors'], ['GROUP', 'One blood group']].map(([k, l]) => (
            <label key={k} className={`cursor-pointer rounded-xl border px-3 py-2 text-sm font-semibold ${form.audience === k ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600'}`}>
              <input type="radio" name="audience" value={k} checked={form.audience === k} onChange={() => setForm({ ...form, audience: k })} className="sr-only" />
              {l}
            </label>
          ))}
          {form.audience === 'GROUP' && (
            <select aria-label="Blood group" value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold">
              {GROUPS.map((g) => <option key={g} value={g}>{groupLabel(g)} donors</option>)}
            </select>
          )}
        </div>
        {reach && (
          <p className="mt-2 text-sm text-slate-600">
            Reaches <strong className="tabular-nums">{reach.people}</strong> people, <strong className="tabular-nums">{reach.phones}</strong> with the app on their phone.
          </p>
        )}
      </fieldset>
      <div>
        <label htmlFor="bc-title" className="mb-1.5 block text-sm font-bold text-slate-700">Title</label>
        <input id="bc-title" className={input} maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Blood donation camp this Sunday" />
      </div>
      <div>
        <label htmlFor="bc-body" className="mb-1.5 block text-sm font-bold text-slate-700">Message</label>
        <textarea id="bc-body" className={`${input} min-h-[110px]`} maxLength={500} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Where, when, and who should come." />
        <p className="mt-1 text-right text-xs text-slate-400">{form.body.length}/500</p>
      </div>
      <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 font-bold text-white hover:bg-brand-700 disabled:opacity-60">
        <Megaphone className="h-4 w-4" /> {busy ? 'Sending...' : 'Send broadcast'}
      </button>
    </form>
  );
}

/** Who did what in the admin console. */
export function ActivityLog() {
  const [page, setPage] = useState(0);
  const [d, setD] = useState(null);
  useEffect(() => {
    axiosInstance.get('/api/admin/activity', { params: { page, size: 50 } }).then((r) => setD(r.data?.data)).catch(() => setD({ content: [] }));
  }, [page]);
  if (!d) return <div className="py-12 text-center text-slate-400 font-semibold">Loading...</div>;
  const items = d.content || [];
  return (
    <section className="space-y-3">
      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center text-slate-500">No admin actions yet.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-card-soft overflow-hidden">
          <ul className="lg:hidden divide-y divide-slate-100">
            {items.map((a) => (
              <li key={a.id} className="p-4">
                <p className="font-semibold text-slate-800">{a.action}</p>
                {a.details && <p className="text-sm text-slate-600 break-words">{a.details}</p>}
                <p className="mt-1 text-xs text-slate-400 break-all">{fmt(a.createdAt)}{a.adminEmail ? ` · ${a.adminEmail}` : ''}</p>
              </li>
            ))}
          </ul>
          <table className="hidden lg:table w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3">When</th><th className="px-4 py-3">What</th><th className="px-4 py-3">Details</th><th className="px-4 py-3">Admin</th></tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-3 whitespace-nowrap text-slate-500">{fmt(a.createdAt)}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{a.action}</td>
                  <td className="px-4 py-3 text-slate-600">{a.details || '-'}</td>
                  <td className="px-4 py-3 text-slate-500">{a.adminEmail || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {d.totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40">Newer</button>
          <span className="text-slate-500">Page {page + 1} of {d.totalPages}</span>
          <button type="button" disabled={page + 1 >= d.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40">Older</button>
        </div>
      )}
    </section>
  );
}


