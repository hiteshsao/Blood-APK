import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard, Store, Users, Droplet, Flag, CheckCircle2, XCircle,
  Search, RefreshCw, Ban, Unlock, Phone, MapPin, BookOpen, Eye, EyeOff, Pencil, Plus, Star,
  Siren, Megaphone, History,
} from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { useToast } from '../context/ToastContext';
import { mediaUrl } from '../utils/media';
import { ActivityLog, Broadcast, ExportButtons, Insights, LiveSos } from '../components/admin/DashboardSections';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'sos', label: 'Live SOS', icon: Siren },
  { key: 'businesses', label: 'Business approvals', icon: Store },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'requests', label: 'Blood requests', icon: Droplet },
  { key: 'directory', label: 'Directory', icon: BookOpen },
  { key: 'reports', label: 'Reports', icon: Flag },
  { key: 'broadcast', label: 'Broadcast', icon: Megaphone },
  { key: 'activity', label: 'Activity log', icon: History },
];

const STATUS_STYLE = {
  PENDING: 'bg-amber-50 text-amber-700',
  VERIFIED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-slate-100 text-slate-600',
  SUSPENDED: 'bg-red-50 text-red-700',
  ACCEPTED: 'bg-blue-50 text-blue-700',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
  EXPIRED: 'bg-slate-100 text-slate-500',
  ACTIVE: 'bg-emerald-50 text-emerald-700',
  BLOCKED: 'bg-red-50 text-red-700',
  HIDDEN: 'bg-slate-100 text-slate-500',
};

const Pill = ({ value }) => (
  <span className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-md ${STATUS_STYLE[value] || 'bg-slate-100 text-slate-600'}`}>
    {value}
  </span>
);

const fmtDate = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const bg = (g) => (g ? g.replace('_POSITIVE', '+').replace('_NEGATIVE', '-') : '-');
const errMsg = (e, f) => e?.response?.data?.message || f;

function Card({ label, value, tone = 'brand' }) {
  const tones = { brand: 'text-brand-700', amber: 'text-amber-600', green: 'text-emerald-600', slate: 'text-slate-700' };
  return (
    <div className="h-full bg-white rounded-2xl border border-slate-100 shadow-card-soft p-4 sm:p-5">
      <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`text-2xl sm:text-3xl font-extrabold mt-1 ${tones[tone]}`}>{value ?? '-'}</p>
    </div>
  );
}

function Overview({ goTo }) {
  const [d, setD] = useState(null);
  useEffect(() => {
    axiosInstance.get('/api/admin/overview').then((r) => setD(r.data?.data)).catch(() => setD({}));
  }, []);
  if (!d) return <Loading />;
  const req = d.bloodRequests || {};
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card label="Users" value={d.users} tone="slate" />
        <Card label="Donors" value={d.donors} />
        <Card label="Open blood requests" value={(req.PENDING || 0) + (req.ACCEPTED || 0)} />
        <Card label="Lives helped" value={req.COMPLETED} tone="green" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button type="button" onClick={() => goTo('businesses')} className="text-left h-full">
          <Card label="Businesses waiting" value={d.pendingBusinesses} tone="amber" />
        </button>
        <Card label="Owner-managed businesses" value={d.ownerBusinesses} tone="green" />
        <Card label="Directory listings" value={d.listings} tone="slate" />
        <button type="button" onClick={() => goTo('reports')} className="text-left h-full">
          <Card label="Reports" value={d.reports} tone={d.reports ? 'brand' : 'slate'} />
        </button>
      </div>
      {d.pendingBusinesses > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm font-semibold text-amber-800 flex items-center justify-between">
          {d.pendingBusinesses} business request(s) are waiting for your approval.
          <button type="button" onClick={() => goTo('businesses')} className="bg-amber-600 text-white px-3 py-1.5 rounded-lg font-bold">
            Review
          </button>
        </div>
      )}
      <Insights />
      <div className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-4">
        <ExportButtons />
      </div>
    </div>
  );
}

function Loading() {
  return <div className="py-16 text-center text-slate-400 font-semibold">Loading...</div>;
}

function Empty({ children }) {
  return <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center text-slate-500">{children}</div>;
}

function Businesses() {
  const { toast } = useToast();
  const [status, setStatus] = useState('PENDING');
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(null);
  const load = useCallback(() => {
    setRows(null);
    axiosInstance
      .get('/api/admin/business/submissions', { params: status ? { status } : {} })
      .then((r) => setRows(r.data?.data || []))
      .catch(() => setRows([]));
  }, [status]);
  useEffect(load, [load]);

  const act = async (row, action) => {
    const s = row.submission;
    let body;
    if (action === 'reject') {
      const reason = window.prompt(`Why is "${s.details.name}" not approved? The owner will see this.`, '');
      if (reason === null) return;
      if (!reason.trim()) { toast.error('Write a reason so the owner can fix it.'); return; }
      body = { reason };
    }
    setBusy(s.id);
    try {
      await axiosInstance.put(`/api/admin/business/submissions/${s.id}/${action}`, body);
      toast.success(`${s.details.name}: ${action === 'approve' ? 'approved and live' : 'rejected'}`);
      load();
    } catch (e) {
      toast.error(errMsg(e, 'Action failed'));
    } finally {
      setBusy(null);
    }
  };

  const TYPE = { NEW: 'New business', EDIT: 'Changes to live business', CLAIM: 'Claim of existing listing' };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {['PENDING', 'APPROVED', 'REJECTED', ''].map((s) => (
          <button
            key={s || 'ALL'}
            type="button"
            onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-full text-sm font-bold border ${status === s ? 'bg-brand-700 border-brand-700 text-white' : 'bg-white border-slate-200 text-slate-600'}`}
          >
            {s || 'All'}
          </button>
        ))}
      </div>
      {!rows ? <Loading /> : rows.length === 0 ? <Empty>{status === 'PENDING' ? 'Nothing waiting for approval.' : 'No requests here.'}</Empty> : (
        <div className="space-y-4">
          {rows.map((row) => {
            const s = row.submission;
            const d = s.details;
            const cur = row.currentListing;
            const changed = (k, v) => cur && (cur[k] || '') !== (v || '');
            return (
              <div key={s.id} className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {s.logoUrl && <img src={mediaUrl(s.logoUrl)} alt="" className="w-16 h-16 rounded-xl object-cover border shrink-0" />}
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wider text-brand-700">{TYPE[s.type]}</p>
                      <h3 className="text-lg font-extrabold text-navy-900">{d.name}</h3>
                      <p className="text-sm text-slate-500">{s.categoryName} · {d.mohalla} · sent {fmtDate(s.createdAt)}</p>
                    </div>
                  </div>
                  <Pill value={s.status} />
                </div>

                <div className="grid md:grid-cols-2 gap-4 mt-4 text-sm">
                  <div className="space-y-1.5 text-slate-700">
                    <p className={changed('address', d.address) ? 'bg-amber-50 rounded px-1' : ''}><MapPin className="w-3.5 h-3.5 inline mr-1" />{d.address}</p>
                    <p className={changed('phones', d.phones) ? 'bg-amber-50 rounded px-1' : ''}><Phone className="w-3.5 h-3.5 inline mr-1" />{d.phones}{d.whatsapp ? ` · WhatsApp ${d.whatsapp}` : ''}</p>
                    {d.hours && <p>Timing: {d.hours}</p>}
                    {d.description && <p className="text-slate-600 whitespace-pre-line">{d.description}</p>}
                    {d.latitude != null && (
                      <a className="text-brand-700 font-bold" href={`https://www.google.com/maps/search/?api=1&query=${d.latitude},${d.longitude}`} target="_blank" rel="noreferrer">See location on map</a>
                    )}
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3 text-slate-700">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Owner</p>
                    {row.owner ? (
                      <>
                        <p className="font-bold">{row.owner.name}</p>
                        <p>{row.owner.email}</p>
                        <p>{row.owner.phone || 'No phone'} · joined {fmtDate(row.owner.joinedAt)}</p>
                      </>
                    ) : <p>Account deleted</p>}
                    {cur && (
                      <>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mt-3 mb-1">Listing now</p>
                        <p className="font-bold">{cur.name}</p>
                        <p>{cur.address || '-'} · {cur.phones || '-'}</p>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 mt-4 overflow-x-auto">
                  {s.photoUrls.map((u) => (
                    <a key={u} href={mediaUrl(u)} target="_blank" rel="noreferrer" className="shrink-0">
                      <img src={mediaUrl(u)} alt="" className="w-36 h-28 object-cover rounded-xl border" />
                    </a>
                  ))}
                </div>

                {s.rejectReason && <p className="text-sm font-semibold text-slate-600 mt-3">Reason given: {s.rejectReason}</p>}
                {s.status === 'PENDING' && (
                  <div className="flex flex-wrap gap-2 mt-4">
                    <Btn onClick={() => act(row, 'approve')} icon={CheckCircle2} tone="green" disabled={busy === s.id}>Approve</Btn>
                    <Btn onClick={() => act(row, 'reject')} icon={XCircle} disabled={busy === s.id}>Reject</Btn>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Btn({ onClick, icon: Icon, tone = 'red', disabled, children }) {
  const cls = tone === 'green' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-white border border-red-200 text-red-700 hover:bg-red-50';
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`inline-flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-lg disabled:opacity-50 ${cls}`}>
      <Icon className="w-4 h-4" /> {children}
    </button>
  );
}

function UsersTab() {
  const { toast } = useToast();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const load = useCallback(() => {
    setData(null);
    axiosInstance
      .get('/api/admin/users', { params: { q: query, page, size: 20 } })
      .then((r) => setData(r.data?.data))
      .catch(() => setData({ content: [], totalPages: 0 }));
  }, [query, page]);
  useEffect(load, [load]);

  const toggle = async (u) => {
    const action = u.active ? 'block' : 'unblock';
    if (u.active && !window.confirm(`Block ${u.name}? They will be signed out and cannot log in.`)) return;
    try {
      await axiosInstance.put(`/api/admin/users/${u.id}/${action}`);
      toast.success(`${u.name} ${action}ed`);
      load();
    } catch (e) {
      toast.error(errMsg(e, 'Action failed'));
    }
  };

  return (
    <div>
      <form
        onSubmit={(e) => { e.preventDefault(); setPage(0); setQuery(q.trim()); }}
        className="flex items-center bg-white border border-slate-200 rounded-xl p-1 max-w-md mb-4"
      >
        <Search className="w-4 h-4 text-slate-400 ml-3" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or phone" className="flex-1 px-3 py-2 outline-none text-sm font-medium" />
        <button className="bg-brand-700 text-white text-sm font-bold px-4 py-2 rounded-lg">Search</button>
      </form>
      {!data ? <Loading /> : data.content.length === 0 ? <Empty>No users found.</Empty> : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-card-soft overflow-hidden">
          {/* Phones: one card per user, Block button always in view */}
          <ul className="lg:hidden divide-y divide-slate-100">
            {data.content.map((u) => (
              <li key={u.id} className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-navy-900 break-words">{u.name}</p>
                  <p className="text-xs text-slate-600 break-all">{u.email}</p>
                  <p className="text-xs text-slate-500">{u.phone}{u.city ? ` · ${u.city}` : ''}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {u.role === 'ADMIN' ? <Pill value="ADMIN" /> : u.donor ? <span className="text-xs font-bold text-brand-700">Donor {bg(u.bloodGroup)}</span> : <span className="text-xs text-slate-500">User</span>}
                    {u.active ? <Pill value="ACTIVE" /> : <Pill value="BLOCKED" />}
                    <span className="text-[11px] text-slate-400">Joined {fmtDate(u.createdAt)}</span>
                  </div>
                </div>
                {u.role !== 'ADMIN' && (
                  <button type="button" onClick={() => toggle(u)} className={`shrink-0 inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg ${u.active ? 'text-red-700 border border-red-200 hover:bg-red-50' : 'bg-emerald-600 text-white'}`}>
                    {u.active ? <><Ban className="w-3.5 h-3.5" /> Block</> : <><Unlock className="w-3.5 h-3.5" /> Unblock</>}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">City</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.content.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-bold text-navy-900">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}<br /><span className="text-xs">{u.phone}</span></td>
                  <td className="px-4 py-3">
                    {u.role === 'ADMIN' ? <Pill value="ADMIN" /> : u.donor ? <span className="text-xs font-bold text-brand-700">Donor {bg(u.bloodGroup)}</span> : <span className="text-xs text-slate-500">User</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.city || '-'}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{fmtDate(u.createdAt)}</td>
                  <td className="px-4 py-3">{u.active ? <Pill value="ACTIVE" /> : <Pill value="BLOCKED" />}</td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== 'ADMIN' && (
                      <button type="button" onClick={() => toggle(u)} className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg ${u.active ? 'text-red-700 border border-red-200 hover:bg-red-50' : 'bg-emerald-600 text-white'}`}>
                        {u.active ? <><Ban className="w-3.5 h-3.5" /> Block</> : <><Unlock className="w-3.5 h-3.5" /> Unblock</>}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <div className="flex items-center justify-between px-4 py-3 text-sm text-slate-500 border-t border-slate-100">
            <span>{data.totalElements} users</span>
            <div className="flex gap-2">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40">Prev</button>
              <button type="button" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Requests() {
  const { toast } = useToast();
  const [status, setStatus] = useState('PENDING');
  const [rows, setRows] = useState(null);
  const load = useCallback(() => {
    setRows(null);
    axiosInstance
      .get('/api/admin/blood-requests', { params: status ? { status } : {} })
      .then((r) => setRows(r.data?.data || []))
      .catch(() => setRows([]));
  }, [status]);
  useEffect(load, [load]);

  const close = async (r) => {
    if (!window.confirm(`Close request for ${r.patientName}? Use this for fake or abusive requests.`)) return;
    try {
      await axiosInstance.put(`/api/admin/blood-requests/${r.id}/close`);
      toast.success('Request closed');
      load();
    } catch (e) {
      toast.error(errMsg(e, 'Could not close'));
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {['PENDING', 'ACCEPTED', 'COMPLETED', 'CANCELLED', 'EXPIRED', ''].map((s) => (
          <button key={s || 'ALL'} type="button" onClick={() => setStatus(s)}
            className={`px-3 py-1.5 rounded-full text-sm font-bold border ${status === s ? 'bg-brand-700 border-brand-700 text-white' : 'bg-white border-slate-200 text-slate-600'}`}>
            {s || 'All'}
          </button>
        ))}
      </div>
      {!rows ? <Loading /> : rows.length === 0 ? <Empty>No blood requests here.</Empty> : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.id} className={`bg-white rounded-2xl border shadow-card-soft p-4 flex flex-wrap items-center gap-4 ${r.reports ? 'border-red-200' : 'border-slate-100'}`}>
              <span className="w-12 h-12 rounded-xl bg-brand-50 text-brand-700 font-extrabold flex items-center justify-center">{bg(r.bloodGroup)}</span>
              <div className="flex-1 min-w-[200px]">
                <p className="font-extrabold text-navy-900">{r.patientName} <span className="text-slate-400 font-semibold">· {r.units} unit(s) · {r.city}</span></p>
                <p className="text-xs text-slate-500 mt-0.5">
                  By {r.requesterName} ({r.requesterPhone}){r.donorName ? ` · Donor: ${r.donorName}` : ''} · {fmtDate(r.createdAt)}
                </p>
              </div>
              {r.urgency && <span className="text-xs font-bold text-orange-600">{r.urgency}</span>}
              {r.reports > 0 && <span className="text-xs font-bold text-red-700 flex items-center gap-1"><Flag className="w-3.5 h-3.5" /> {r.reports}</span>}
              <Pill value={r.status} />
              {(r.status === 'PENDING' || r.status === 'ACCEPTED') && (
                <button type="button" onClick={() => close(r)} className="text-xs font-bold text-red-700 border border-red-200 px-2.5 py-1.5 rounded-lg hover:bg-red-50">Close</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const EMPTY_FORM = {
  id: null, categoryId: '', name: '', mohalla: '', address: '', phones: '', whatsapp: '', hours: '', description: '', verified: false, featured: false,
};

function AreasManager({ areas, reload }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await axiosInstance.post('/api/admin/directory/localities', { name: name.trim() });
      toast.success('Area added');
      setName('');
      reload();
    } catch (err) {
      toast.error(errMsg(err, 'Could not add'));
    }
  };
  const toggle = async (a) => {
    try {
      await axiosInstance.put(`/api/admin/directory/localities/${a.id}/${a.active ? 'hide' : 'show'}`);
      reload();
    } catch (err) {
      toast.error(errMsg(err, 'Action failed'));
    }
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-4 mb-4">
      <button type="button" onClick={() => setOpen(!open)} className="font-extrabold text-navy-900 text-sm flex items-center gap-2">
        <MapPin className="w-4 h-4 text-brand-700" /> Area names ({areas.filter((a) => a.active).length}) {open ? '▲' : '▼'}
      </button>
      {open && (
        <div className="mt-3">
          <form onSubmit={add} className="flex gap-2 mb-3 max-w-md">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New area name" className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm" aria-label="New area name" />
            <button className="bg-brand-700 text-white text-sm font-bold px-4 py-2 rounded-lg">Add</button>
          </form>
          <div className="flex flex-wrap gap-2">
            {areas.map((a) => (
              <button key={a.id} type="button" onClick={() => toggle(a)} title={a.active ? 'Click to hide' : 'Click to show'}
                className={`text-xs font-bold px-2.5 py-1 rounded-full border ${a.active ? 'bg-brand-50 border-brand-100 text-brand-800' : 'bg-slate-50 border-slate-200 text-slate-400 line-through'}`}>
                {a.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DirectoryAdmin() {
  const { toast } = useToast();
  const [cats, setCats] = useState([]);
  const [catFilter, setCatFilter] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const [areas, setAreas] = useState([]);
  const loadAreas = useCallback(() => {
    axiosInstance.get('/api/admin/directory/localities').then((r) => setAreas(r.data?.data || [])).catch(() => setAreas([]));
  }, []);
  useEffect(() => {
    axiosInstance.get('/api/admin/directory/categories').then((r) => setCats(r.data?.data || [])).catch(() => setCats([]));
    loadAreas();
  }, [loadAreas]);

  const load = useCallback(() => {
    setData(null);
    const params = { page, size: 25 };
    if (catFilter) params.categoryId = catFilter;
    if (query) params.q = query;
    axiosInstance
      .get('/api/admin/directory/listings', { params })
      .then((r) => setData(r.data?.data))
      .catch(() => setData({ content: [], totalPages: 0, totalElements: 0 }));
  }, [page, catFilter, query]);
  useEffect(load, [load]);

  const sortedCats = [...cats].sort((a, b) => a.name.localeCompare(b.name));

  const save = async (e) => {
    e.preventDefault();
    if (!form.categoryId || !form.name.trim()) return toast.error('Category and name are required.');
    setSaving(true);
    const body = {
      categoryId: Number(form.categoryId), name: form.name, mohalla: form.mohalla, address: form.address, phones: form.phones,
      whatsapp: form.whatsapp, hours: form.hours, description: form.description, verified: form.verified, featured: form.featured,
    };
    try {
      if (form.id) await axiosInstance.put(`/api/admin/directory/listings/${form.id}`, body);
      else await axiosInstance.post('/api/admin/directory/listings', body);
      toast.success(form.id ? 'Listing updated' : 'Listing added');
      setForm(null);
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Could not save'));
    } finally {
      setSaving(false);
    }
  };

  const editListing = (l) => setForm({
    id: l.id, categoryId: String(l.categoryId), name: l.name, mohalla: l.mohalla || '', address: l.address || '',
    phones: l.phones || '', whatsapp: l.whatsapp || '', hours: l.hours || '', description: l.description || '',
    verified: l.verified, featured: l.featured,
  });

  const feature = async (l) => {
    try {
      await axiosInstance.put(`/api/admin/directory/listings/${l.id}/${l.featured ? 'unfeature' : 'feature'}`);
      toast.success(l.featured ? 'No longer on top' : 'Pinned to the top of its category');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Action failed'));
    }
  };

  const toggle = async (l) => {
    try {
      await axiosInstance.put(`/api/admin/directory/listings/${l.id}/${l.active ? 'hide' : 'show'}`);
      toast.success(l.active ? 'Hidden from users' : 'Visible again');
      load();
    } catch (err) {
      toast.error(errMsg(err, 'Action failed'));
    }
  };

  const field = 'w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500';

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <form
          onSubmit={(e) => { e.preventDefault(); setPage(0); setQuery(q.trim()); }}
          className="flex items-center bg-white border border-slate-200 rounded-xl p-1 flex-1 min-w-[240px] max-w-md"
        >
          <Search className="w-4 h-4 text-slate-400 ml-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, address or phone" className="flex-1 px-3 py-2 outline-none text-sm font-medium" />
          <button className="bg-brand-700 text-white text-sm font-bold px-4 py-2 rounded-lg">Search</button>
        </form>
        <select
          value={catFilter}
          onChange={(e) => { setPage(0); setCatFilter(e.target.value); }}
          className="bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-semibold"
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {sortedCats.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.count})</option>)}
        </select>
        <button
          type="button"
          onClick={() => setForm({ ...EMPTY_FORM, categoryId: catFilter })}
          className="inline-flex items-center gap-1.5 bg-emerald-600 text-white text-sm font-bold px-4 py-2.5 rounded-xl"
        >
          <Plus className="w-4 h-4" /> Add listing
        </button>
      </div>

      {form && (
        <form onSubmit={save} className="bg-white rounded-2xl border border-brand-200 shadow-card-soft p-5 mb-4 grid sm:grid-cols-2 gap-3">
          <h3 className="sm:col-span-2 font-extrabold text-navy-900">{form.id ? 'Edit listing' : 'New listing'}</h3>
          <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className={field} aria-label="Category">
            <option value="">Choose category</option>
            {sortedCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Business or person name" className={field} aria-label="Name" />
          <input value={form.mohalla} onChange={(e) => setForm({ ...form, mohalla: e.target.value })} placeholder="Area name" className={field} aria-label="Area name" list="admin-areas" />
          <datalist id="admin-areas">{areas.map((a) => <option key={a.id} value={a.name} />)}</datalist>
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Address, Raigarh" className={field} aria-label="Address" />
          <input value={form.phones} onChange={(e) => setForm({ ...form, phones: e.target.value })} placeholder="Phone(s), comma separated" className={field} aria-label="Phones" />
          <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} placeholder="WhatsApp (10-digit)" className={field} aria-label="WhatsApp" />
          <input value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} placeholder="Timing" className={field} aria-label="Timing" />
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="About" className={`${field} sm:col-span-2`} aria-label="About" />
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
            <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
            Featured (shown at the top)
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
            <input type="checkbox" checked={form.verified} onChange={(e) => setForm({ ...form, verified: e.target.checked })} />
            Details confirmed with the business (shows a verified tick)
          </label>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setForm(null)} className="px-4 py-2 rounded-lg border font-bold text-sm">Cancel</button>
            <button disabled={saving} className="px-4 py-2 rounded-lg bg-brand-700 text-white font-bold text-sm disabled:opacity-50">
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      )}

      <AreasManager areas={areas} reload={loadAreas} />

      {!data ? <Loading /> : data.content.length === 0 ? <Empty>No listings found.</Empty> : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-card-soft overflow-hidden">
          {/* Phones: one card per listing with its actions */}
          <ul className="lg:hidden divide-y divide-slate-100">
            {data.content.map((l) => (
              <li key={l.id} className={`p-4 ${l.active ? '' : 'opacity-50'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-navy-900 break-words">
                      {l.name}{l.verified && <CheckCircle2 className="inline w-4 h-4 text-emerald-600 ml-1" />}
                      {l.featured && <Star className="inline w-4 h-4 text-amber-500 ml-1" />}
                    </p>
                    <p className="text-xs text-slate-600">{l.categoryName}{l.claimed && <span className="ml-1 font-bold text-emerald-700">· Owner managed</span>}</p>
                    <p className="text-xs text-slate-500 break-words">{l.mohalla && <b className="text-slate-700">{l.mohalla}. </b>}{l.address}</p>
                    <p className="text-xs text-slate-600">{l.phones || '-'}</p>
                  </div>
                  {l.active ? <Pill value="ACTIVE" /> : <Pill value="HIDDEN" />}
                </div>
                <div className="mt-2 flex gap-1">
                  <button type="button" title="Edit" onClick={() => editListing(l)} className="p-2 rounded-lg border border-slate-200"><Pencil className="w-4 h-4 text-slate-600" /></button>
                  <button type="button" title={l.featured ? 'Remove from top' : 'Pin to top'} onClick={() => feature(l)} className="p-2 rounded-lg border border-slate-200">
                    <Star className={`w-4 h-4 ${l.featured ? 'text-amber-500 fill-amber-400' : 'text-slate-500'}`} />
                  </button>
                  <button type="button" title={l.active ? 'Hide' : 'Show'} onClick={() => toggle(l)} className="p-2 rounded-lg border border-slate-200">
                    {l.active ? <EyeOff className="w-4 h-4 text-red-600" /> : <Eye className="w-4 h-4 text-emerald-600" />}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Area / address</th>
                <th className="px-4 py-3">Phone</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.content.map((l) => (
                <tr key={l.id} className={l.active ? '' : 'opacity-50'}>
                  <td className="px-4 py-3 font-bold text-navy-900">
                    {l.name}{l.verified && <CheckCircle2 className="inline w-4 h-4 text-emerald-600 ml-1" />}
                    {l.featured && <Star className="inline w-4 h-4 text-amber-500 ml-1" />}
                    {l.claimed && <span className="block text-[11px] font-bold text-emerald-700">Owner managed</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{l.categoryName}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs max-w-[220px]">{l.mohalla && <b className="text-slate-700">{l.mohalla}. </b>}{l.address}</td>
                  <td className="px-4 py-3 text-slate-600 text-xs">{l.phones || '-'}</td>
                  <td className="px-4 py-3">{l.active ? <Pill value="ACTIVE" /> : <Pill value="HIDDEN" />}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => editListing(l)}
                      className="p-1.5 rounded-lg hover:bg-slate-100"
                    >
                      <Pencil className="w-4 h-4 text-slate-600" />
                    </button>
                    <button type="button" title={l.featured ? 'Remove from top' : 'Pin to top'} onClick={() => feature(l)} className="p-1.5 rounded-lg hover:bg-slate-100">
                      <Star className={`w-4 h-4 ${l.featured ? 'text-amber-500 fill-amber-400' : 'text-slate-500'}`} />
                    </button>
                    <button type="button" title={l.active ? 'Hide' : 'Show'} onClick={() => toggle(l)} className="p-1.5 rounded-lg hover:bg-slate-100">
                      {l.active ? <EyeOff className="w-4 h-4 text-red-600" /> : <Eye className="w-4 h-4 text-emerald-600" />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <div className="flex items-center justify-between px-4 py-3 text-sm text-slate-500 border-t border-slate-100">
            <span>{data.totalElements} listings</span>
            <div className="flex gap-2">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40">Prev</button>
              <button type="button" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)} className="px-3 py-1 rounded-lg border disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Reports() {
  const { toast } = useToast();
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(null);
  const load = useCallback(() => {
    axiosInstance.get('/api/admin/reports').then((r) => setRows(r.data?.data || [])).catch(() => setRows([]));
  }, []);
  useEffect(load, [load]);

  const act = async (key, call, ok) => {
    setBusy(key);
    try {
      await call();
      toast.success(ok);
      load();
    } catch (e) {
      toast.error(errMsg(e, 'Could not update the report'));
    } finally {
      setBusy(null);
    }
  };
  const dismiss = (r) => {
    if (!window.confirm('Dismiss this report? Do this after checking it is not a real problem, or after acting on it.')) return;
    act(`${r.kind}-${r.id}`, () => axiosInstance.delete(`/api/admin/reports/${r.kind}/${r.id}`), 'Report dismissed');
  };
  const closeRequest = (r) => {
    if (!window.confirm(`Close blood request #${r.targetId}? Donors stop seeing it.`)) return;
    act(`${r.kind}-${r.id}`, () => axiosInstance.put(`/api/admin/blood-requests/${r.targetId}/close`), 'Request closed');
  };

  if (!rows) return <Loading />;
  if (rows.length === 0) return <Empty>No reports. All clear.</Empty>;
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={`${r.kind}-${r.id}`} className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-extrabold text-navy-900">
              {r.kind === 'BLOOD_REQUEST' ? 'Blood request' : 'Business'}: {r.targetLabel}
            </p>
            <span className="text-xs text-slate-400">{fmtDate(r.createdAt)}</span>
          </div>
          <p className="text-sm text-slate-600 mt-1">{r.reason || 'No reason given'}</p>
          <p className="text-xs text-slate-400 mt-1">
            Reporter user #{r.reporterId} · target #{r.targetId}
            {r.targetStatus && <> · request is <b className="text-slate-600">{r.targetStatus}</b></>}
          </p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            {r.kind === 'BLOOD_REQUEST' && ['PENDING', 'ACCEPTED'].includes(r.targetStatus) && (
              <button type="button" disabled={busy === `${r.kind}-${r.id}`} onClick={() => closeRequest(r)}
                className="text-xs font-bold text-red-700 border border-red-200 px-2.5 py-1.5 rounded-lg hover:bg-red-50 disabled:opacity-50">
                Close request
              </button>
            )}
            {r.kind === 'SERVICE_PROVIDER' && (
              <span className="text-xs text-slate-500 self-center">Hide or suspend it from the Directory tab.</span>
            )}
            <button type="button" disabled={busy === `${r.kind}-${r.id}`} onClick={() => dismiss(r)}
              className="text-xs font-bold text-slate-600 border border-slate-200 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 disabled:opacity-50">
              Dismiss
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const [nonce, setNonce] = useState(0);
  const Body = { overview: Overview, businesses: Businesses, users: UsersTab, requests: Requests, directory: DirectoryAdmin, reports: Reports, sos: LiveSos, broadcast: Broadcast, activity: ActivityLog }[tab];
  return (
    <div className="min-h-screen bg-[#FFF8F8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-navy-900">Admin console</h1>
            <p className="text-slate-500 text-sm mt-1">Watch SOS, approve businesses, moderate users and keep the directory genuine.</p>
          </div>
          <button type="button" onClick={() => setNonce(nonce + 1)} className="flex items-center gap-1.5 text-sm font-bold text-brand-700 bg-white border border-brand-200 px-3 py-2 rounded-xl">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto mt-6 pb-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const on = t.key === tab;
            return (
              <button key={t.key} type="button" onClick={() => setTab(t.key)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap ${on ? 'bg-brand-700 text-white shadow-md shadow-red-900/20' : 'bg-white text-slate-600 border border-slate-200'}`}>
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>
        <div className="mt-6" key={`${tab}-${nonce}`}>
          <Body goTo={setTab} />
        </div>
      </div>
    </div>
  );
}
