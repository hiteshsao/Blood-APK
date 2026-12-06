import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Store, Clock, CheckCircle2, XCircle, Eye, Phone, MessageCircle, Share2, Pencil, MapPin, Loader2, BadgeCheck, ExternalLink,
  Star, MessagesSquare, Tag, Globe, Link2,
} from 'lucide-react';
import { businessApi, errorText, timeAgo } from '../api/directoryApi';
import { InstagramIcon } from '../components/directory/Stars';
import axiosInstance from '../api/axiosInstance';
import { useToast } from '../context/ToastContext';
import BusinessForm, { toFormValues } from '../components/BusinessForm';
import { mediaUrl } from '../utils/media';

/**
 * "Launch your business": the owner fills the form, waits for admin approval, and only then gets the
 * Business Dashboard (live listing, open/closed switch, views and calls).
 */
export default function Business() {
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const claimId = params.get('claim');
  const [me, setMe] = useState(null);
  const [claimListing, setClaimListing] = useState(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    axiosInstance.get('/api/business/me')
      .then((r) => setMe(r.data?.data))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load your business. Please try again.'));
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    if (!claimId) return;
    axiosInstance.get(`/api/directory/listings/${claimId}`).then((r) => setClaimListing(r.data?.data)).catch(() => setClaimListing(null));
  }, [claimId]);

  const send = async (values) => {
    if (claimId) {
      await axiosInstance.post(`/api/business/claim/${claimId}`, values);
      setParams({});
    } else {
      await axiosInstance.post('/api/business', values);
    }
    toast.success('Sent to the admin for approval.');
    setEditing(false);
    load();
  };

  const toggleOpen = async () => {
    const next = !me.listing.openNow;
    try {
      const r = await axiosInstance.put('/api/business/me/open', { open: next });
      setMe((m) => ({ ...m, listing: r.data.data }));
      toast.success(next ? 'Shown as open now' : 'Shown as closed');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Could not update.');
    }
  };

  const sub = me?.latestSubmission;
  const pending = sub?.status === 'PENDING';
  const rejected = sub?.status === 'REJECTED';

  return (
    <div className="min-h-screen bg-[#FFF8F8]">
      <section className="bg-gradient-brand text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <p className="text-red-100 font-bold text-sm uppercase tracking-wider flex items-center gap-2"><Store className="w-4 h-4" /> Raigarh City Directory</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-1">
            {me?.dashboardOpen ? 'Business Dashboard' : 'Launch your business'}
          </h1>
          <p className="text-red-100 mt-1">
            {me?.dashboardOpen ? 'Your business is live. People can call and WhatsApp you directly.' : 'Free listing with photos, timing and WhatsApp. Live after admin approval.'}
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {error && <p className="text-red-600 font-semibold">{error}</p>}
        {!me && !error && <div className="h-64 bg-white rounded-3xl border animate-pulse" />}

        {me && (
          <>
            {/* Status banner for the latest request */}
            {pending && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex gap-3">
                <Clock className="w-6 h-6 text-amber-600 shrink-0" />
                <div>
                  <p className="font-extrabold text-amber-900">
                    {sub.type === 'EDIT' ? 'Your changes are waiting for approval' : sub.type === 'CLAIM' ? 'Your claim is waiting for approval' : 'Waiting for admin approval'}
                  </p>
                  <p className="text-sm text-amber-800 mt-0.5">
                    Sent on {new Date(sub.createdAt).toLocaleString('en-IN')}. You will get a notification when the admin decides.
                    {me.dashboardOpen && ' Your live listing stays as it is until then.'}
                  </p>
                </div>
              </div>
            )}
            {rejected && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex gap-3">
                <XCircle className="w-6 h-6 text-red-600 shrink-0" />
                <div>
                  <p className="font-extrabold text-red-900">Not approved</p>
                  <p className="text-sm text-red-800 mt-0.5">Reason: {sub.rejectReason}</p>
                  <p className="text-sm text-red-800">Fix it and send again.</p>
                </div>
              </div>
            )}

            {me.dashboardOpen && !editing ? (
              <Dashboard me={me} pending={pending} onEdit={() => setEditing(true)} onToggleOpen={toggleOpen} onReload={load} />
            ) : pending && !editing ? (
              <PendingPreview sub={sub} onEdit={() => setEditing(true)} />
            ) : (
              <div className="bg-white rounded-3xl border border-slate-100 shadow-card-soft p-6 sm:p-8">
                {claimId && claimListing && !me.dashboardOpen && (
                  <div className="mb-6 bg-brand-50 border border-brand-100 rounded-2xl p-4 text-sm">
                    <p className="font-extrabold text-navy-900">Claiming: {claimListing.name}</p>
                    <p className="text-slate-600">Check the details, add photos and send. The admin will confirm that you own this business.</p>
                  </div>
                )}
                <h2 className="text-xl font-extrabold text-navy-900 mb-5">
                  {me.dashboardOpen ? 'Edit your business' : claimId ? 'Claim this business' : 'Your business details'}
                </h2>
                <BusinessForm
                  key={`${claimListing?.id || ''}-${sub?.id || ''}-${editing}`}
                  initial={
                    (pending || rejected) ? toFormValues(sub)
                      : me.dashboardOpen ? toFormValues(me.listing)
                        : claimListing ? { ...toFormValues(claimListing), logoId: '', photoIds: [] }
                          : null
                  }
                  submitLabel={me.dashboardOpen ? 'Send changes for approval' : 'Send for approval'}
                  onSubmit={send}
                  onCancel={editing ? () => setEditing(false) : null}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PendingPreview({ sub, onEdit }) {
  const d = sub.details;
  return (
    <div className="bg-white rounded-3xl border border-slate-100 shadow-card-soft p-6 sm:p-8">
      <div className="flex items-start gap-4">
        {sub.logoUrl && <img src={mediaUrl(sub.logoUrl)} alt="" className="w-20 h-20 rounded-2xl object-cover border" />}
        <div className="min-w-0">
          <h2 className="text-2xl font-extrabold text-navy-900">{d.name}</h2>
          <p className="text-sm text-slate-500">{sub.categoryName} • {d.mohalla}</p>
          <p className="text-sm text-slate-600 mt-2 flex gap-1.5"><MapPin className="w-4 h-4 mt-0.5 shrink-0" />{d.address}</p>
          <p className="text-sm text-slate-600 mt-1 flex gap-1.5"><Phone className="w-4 h-4 mt-0.5 shrink-0" />{d.phones}</p>
        </div>
      </div>
      <div className="flex gap-2 mt-5 flex-wrap">
        {sub.photoUrls.map((u) => <img key={u} src={mediaUrl(u)} alt="" className="w-32 h-24 object-cover rounded-xl border" />)}
      </div>
      <button type="button" onClick={onEdit} className="mt-6 inline-flex items-center gap-2 border border-slate-200 rounded-xl px-4 py-2.5 font-bold text-slate-700 hover:bg-slate-50">
        <Pencil className="w-4 h-4" /> Change details
      </button>
    </div>
  );
}

function Dashboard({ me, pending, onEdit, onToggleOpen, onReload }) {
  const l = me.listing;
  const s = me.stats || { views: 0, calls: 0, whatsapps: 0, shares: 0, days: [] };
  const [busy, setBusy] = useState(false);
  const cards = [
    { label: l.ratingCount ? `Rating (${l.ratingCount})` : 'Rating', value: l.ratingCount ? Number(l.rating).toFixed(1) : '–', icon: Star, cls: 'text-amber-600 bg-amber-50' },
    { label: 'Enquiries', value: me.leads30Days || 0, icon: MessagesSquare, cls: 'text-navy-900 bg-slate-100' },
    { label: 'Profile views', value: s.views, icon: Eye, cls: 'text-sky-700 bg-sky-50' },
    { label: 'Calls', value: s.calls, icon: Phone, cls: 'text-brand-700 bg-brand-50' },
    { label: 'WhatsApp', value: s.whatsapps, icon: MessageCircle, cls: 'text-emerald-700 bg-emerald-50' },
    { label: 'Shares', value: s.shares, icon: Share2, cls: 'text-violet-700 bg-violet-50' },
  ];
  const max = Math.max(1, ...s.days.map((d) => d.views + d.calls + d.whatsapps));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-100 shadow-card-soft p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row gap-5 sm:items-start">
          {l.logoUrl && <img src={mediaUrl(l.logoUrl)} alt="" className="w-24 h-24 rounded-2xl object-cover border" />}
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
              {l.name} {l.verified && <BadgeCheck className="w-6 h-6 text-emerald-600" aria-label="Verified" />}
            </h2>
            <p className="text-sm text-slate-500">{l.categoryName} • {l.mohalla}</p>
            <p className="text-sm text-slate-600 mt-2 flex gap-1.5"><MapPin className="w-4 h-4 mt-0.5 shrink-0" />{l.address}</p>
            {l.hours && <p className="text-sm text-slate-600 mt-1 flex gap-1.5"><Clock className="w-4 h-4 mt-0.5 shrink-0" />{l.hours}</p>}
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <button
              type="button"
              disabled={busy}
              onClick={async () => { setBusy(true); await onToggleOpen(); setBusy(false); }}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-bold text-sm border ${l.openNow ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}
              aria-pressed={l.openNow}
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <span className={`w-2.5 h-2.5 rounded-full ${l.openNow ? 'bg-emerald-500' : 'bg-slate-400'}`} />}
              {l.openNow ? 'Open now' : 'Closed'} <span className="font-medium text-xs opacity-70">(tap to change)</span>
            </button>
            {!pending && (
              <button type="button" onClick={onEdit} className="inline-flex items-center gap-2 border border-slate-200 rounded-xl px-4 py-2 font-bold text-slate-700 hover:bg-slate-50 text-sm">
                <Pencil className="w-4 h-4" /> Edit details
              </button>
            )}
            <Link to={`/directory?listing=${l.id}`} className="inline-flex items-center gap-1 text-sm font-bold text-brand-700">
              See it in the directory <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
        {l.photoUrls?.length > 0 && (
          <div className="flex gap-2 mt-5 overflow-x-auto">
            {l.photoUrls.map((u) => <img key={u} src={mediaUrl(u)} alt="" className="w-36 h-28 object-cover rounded-xl border shrink-0" />)}
          </div>
        )}
      </div>

      <LeadsCard newLeads={me.newLeads || 0} onSeen={onReload} />

      <div className="grid lg:grid-cols-2 gap-6">
        <OfferCard l={l} onSaved={onReload} />
        <LinksCard l={l} onSaved={onReload} />
      </div>

      <div>
        <h3 className="font-extrabold text-navy-900 mb-3">Last 30 days</h3>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-5">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${c.cls}`}><Icon className="w-5 h-5" /></span>
                <p className="text-3xl font-extrabold text-navy-900 mt-3">{c.value}</p>
                <p className="text-sm text-slate-500 font-semibold">{c.label}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-card-soft p-6">
        <h3 className="font-extrabold text-navy-900 mb-4">Daily activity</h3>
        {s.days.length === 0 ? (
          <p className="text-sm text-slate-500">No views or calls yet. Share your listing with customers to get started.</p>
        ) : (
          <div className="space-y-2">
            {s.days.slice().reverse().map((d) => (
              <div key={d.day} className="flex items-center gap-3 text-sm">
                <span className="w-24 text-slate-500 shrink-0">{new Date(d.day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden flex">
                  <span className="bg-sky-400" style={{ width: `${(d.views / max) * 100}%` }} />
                  <span className="bg-brand-600" style={{ width: `${(d.calls / max) * 100}%` }} />
                  <span className="bg-emerald-500" style={{ width: `${(d.whatsapps / max) * 100}%` }} />
                </div>
                <span className="w-40 text-xs text-slate-600 shrink-0">{d.views} views • {d.calls} calls • {d.whatsapps} WA</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {pending ? null : (
        <p className="text-xs text-slate-500 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> Changes to your details go to the admin for approval. Open / closed changes straight away.</p>
      )}
    </div>
  );
}

const card = 'bg-white rounded-3xl border border-slate-100 shadow-card-soft p-6';
const label = 'text-xs font-black uppercase tracking-wider text-slate-400';
const btn = 'inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold text-sm';

/** Customer "Get best price" enquiries. Opening the list marks them seen. */
function LeadsCard({ newLeads, onSeen }) {
  const [leads, setLeads] = useState(null);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');

  const show = async () => {
    setOpen(true);
    setErr('');
    try {
      setLeads(await businessApi.leads());
      if (newLeads) onSeen?.();
    } catch (e) {
      setErr(errorText(e, 'Could not load enquiries'));
    }
  };

  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-2xl bg-navy-900 text-white flex items-center justify-center shrink-0"><MessagesSquare className="w-5 h-5" /></span>
        <div className="flex-1">
          <p className="font-extrabold text-navy-900 flex items-center gap-2">
            Customer enquiries {newLeads > 0 && <span className="text-[11px] bg-brand-600 text-white rounded-md px-1.5 py-0.5">{newLeads} new</span>}
          </p>
          <p className="text-sm text-slate-500">People who asked for a price. Call them back quickly to win the job.</p>
        </div>
        {!open && <button type="button" onClick={show} className={`${btn} bg-brand-700 hover:bg-brand-800 text-white`}>View</button>}
      </div>
      {open && (
        <div className="mt-5 space-y-3">
          {err && <p className="text-sm text-red-600 font-semibold">{err}</p>}
          {!leads && !err && <div className="h-20 rounded-2xl bg-slate-50 animate-pulse" />}
          {leads && leads.length === 0 && <p className="text-sm text-slate-500">No enquiries yet. Customers who tap "Get best price" in your category will show here.</p>}
          {leads && leads.map((x) => (
            <div key={x.id} className={`rounded-2xl border p-4 ${x.seen ? 'border-slate-100' : 'border-brand-200 bg-brand-50/40'}`}>
              <div className="flex items-center gap-2">
                <p className="font-extrabold text-navy-900">{x.customerName}</p>
                {!x.seen && <span className="text-[10px] font-black bg-brand-600 text-white rounded px-1.5">NEW</span>}
                <span className="ml-auto text-xs text-slate-400">{timeAgo(x.createdAt)}</span>
              </div>
              <p className="text-sm text-slate-700 mt-1">{x.message}</p>
              <p className="text-xs text-slate-500 mt-1">{[x.direct ? 'Asked you directly' : `Asked ${x.categoryName || 'your category'}`, x.mohalla].filter(Boolean).join(' • ')}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                <a href={`tel:${x.customerPhone}`} className={`${btn} bg-brand-700 hover:bg-brand-800 text-white`}><Phone className="w-4 h-4" />Call {x.customerPhone}</a>
                {/^[6-9]\d{9}$/.test(x.customerPhone || '') && (
                  <a href={`https://wa.me/91${x.customerPhone}?text=${encodeURIComponent(`Hello ${x.customerName}, this is about your enquiry on MyCityZone: "${x.message}"`)}`}
                    target="_blank" rel="noreferrer" className={`${btn} bg-emerald-50 hover:bg-emerald-100 text-emerald-700`}><MessageCircle className="w-4 h-4" />WhatsApp</a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The owner's offer line: live immediately, no approval. */
function OfferCard({ l, onSaved }) {
  const { toast } = useToast();
  const [value, setValue] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const save = async (v) => {
    setBusy(true);
    setErr('');
    try {
      await businessApi.setOffer(v);
      toast.success(v ? 'Offer is live' : 'Offer removed');
      setValue(null);
      onSaved?.();
    } catch (e) {
      setErr(errorText(e, 'Could not save the offer'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={card}>
      <p className={label}>Offer on your listing</p>
      {value === null ? (
        <>
          <p className={`mt-2 font-bold flex items-center gap-2 ${l.offer ? 'text-amber-800' : 'text-slate-400 font-medium'}`}>
            {l.offer && <Tag className="w-4 h-4" />}{l.offer || 'No offer. Add one like "10% off on first visit" to get more calls.'}
          </p>
          <div className="flex gap-2 mt-4">
            <button type="button" onClick={() => setValue(l.offer || '')} className={`${btn} border border-brand-200 text-brand-700 hover:bg-brand-50`}><Tag className="w-4 h-4" />{l.offer ? 'Change offer' : 'Add offer'}</button>
            {l.offer && <button type="button" disabled={busy} onClick={() => save('')} className={`${btn} border border-slate-200 text-slate-600 hover:bg-slate-50`}>Remove</button>}
          </div>
        </>
      ) : (
        <>
          <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={120} placeholder="e.g. Free home delivery above ₹500"
            className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-400" />
          <p className="text-[11px] text-slate-400 mt-1">{value.length}/120 • Shows on your listing right away</p>
          {err && <p className="text-sm text-red-600 font-semibold mt-1">{err}</p>}
          <div className="flex gap-2 mt-3">
            <button type="button" onClick={() => setValue(null)} className={`${btn} border border-slate-200 text-slate-600`}>Cancel</button>
            <button type="button" disabled={busy} onClick={() => save(value)} className={`${btn} bg-brand-700 hover:bg-brand-800 text-white disabled:opacity-60`}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}Save offer
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const LINKS = [
  { key: 'whatsapp', name: 'WhatsApp number', Icon: MessageCircle, cls: 'text-emerald-700 bg-emerald-50', placeholder: 'e.g. 98XXXXXXXX', type: 'tel', max: 20, show: (v) => v },
  { key: 'instagram', name: 'Instagram', Icon: InstagramIcon, cls: 'text-pink-700 bg-pink-50', placeholder: 'e.g. @yourshop', type: 'text', max: 120, show: (v) => `@${v}` },
  { key: 'website', name: 'Website', Icon: Globe, cls: 'text-sky-700 bg-sky-50', placeholder: 'e.g. www.yourshop.com', type: 'url', max: 200, show: (v) => v.replace(/^https?:\/\//, '') },
];

/** WhatsApp, Instagram and website: live immediately, no approval. A blank box removes that link. */
function LinksCard({ l, onSaved }) {
  const { toast } = useToast();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await businessApi.setLinks(form);
      toast.success('Links saved');
      setForm(null);
      onSaved?.();
    } catch (ex) {
      setErr(errorText(ex, 'Could not save the links'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={card}>
      <p className={label}>WhatsApp, Instagram & website</p>
      {form === null ? (
        <>
          <div className="mt-3 space-y-2.5">
            {LINKS.map(({ key, name, Icon, cls, show }) => (
              <p key={key} className="flex items-center gap-3 text-sm">
                <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${cls}`}><Icon className="w-4 h-4" /></span>
                <span className={l[key] ? 'font-semibold text-slate-800 truncate' : 'text-slate-400'}>{l[key] ? show(l[key]) : `No ${name.toLowerCase()}`}</span>
              </p>
            ))}
          </div>
          <button type="button" onClick={() => { setErr(''); setForm({ whatsapp: l.whatsapp || '', instagram: l.instagram || '', website: l.website || '' }); }}
            className={`${btn} mt-4 border border-brand-200 text-brand-700 hover:bg-brand-50`}><Link2 className="w-4 h-4" />{l.whatsapp || l.instagram || l.website ? 'Edit links' : 'Add links'}</button>
        </>
      ) : (
        <form onSubmit={save} className="mt-3 space-y-2.5">
          {LINKS.map(({ key, name, Icon, cls, placeholder, type, max }) => (
            <label key={key} className="flex items-center gap-3">
              <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${cls}`}><Icon className="w-4 h-4" /></span>
              <input type={type} value={form[key]} maxLength={max} placeholder={placeholder} aria-label={name} autoComplete="off"
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                className="flex-1 min-w-0 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400" />
            </label>
          ))}
          <p className="text-[11px] text-slate-400">Customers see these on your listing right away. Leave a box empty to remove it.</p>
          {err && <p className="text-sm text-red-600 font-semibold">{err}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setForm(null)} className={`${btn} border border-slate-200 text-slate-600`}>Cancel</button>
            <button type="submit" disabled={busy} className={`${btn} bg-brand-700 hover:bg-brand-800 text-white disabled:opacity-60`}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}Save links
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
