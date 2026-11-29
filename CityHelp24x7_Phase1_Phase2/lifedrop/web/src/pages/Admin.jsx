import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard, Wrench, Users, Droplet, Flag, CheckCircle2, XCircle, PauseCircle, PlayCircle,
  Search, RefreshCw, Ban, Unlock, Phone, MapPin, BookOpen, Eye, EyeOff, Pencil, Plus,
} from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { useToast } from '../context/ToastContext';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'providers', label: 'Providers', icon: Wrench },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'requests', label: 'Blood requests', icon: Droplet },
  { key: 'directory', label: 'Directory', icon: BookOpen },
  { key: 'reports', label: 'Reports', icon: Flag },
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
    <div className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`text-3xl font-extrabold mt-1 ${tones[tone]}`}>{value ?? '-'}</p>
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
  const prov = d.providers || {};
  const book = d.bookings || {};
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card label="Users" value={d.users} tone="slate" />
        <Card label="Donors" value={d.donors} />
        <Card label="Open blood requests" value={(req.PENDING || 0) + (req.ACCEPTED || 0)} />
        <Card label="Lives helped" value={req.COMPLETED} tone="green" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button type="button" onClick={() => goTo('providers')} className="text-left">
          <Card label="Providers waiting" value={prov.PENDING} tone="amber" />
        </button>
        <Card label="Verified providers" value={prov.VERIFIED} tone="green" />
        <Card label="Bookings done" value={book.COMPLETED} tone="green" />
        <button type="button" onClick={() => goTo('reports')} className="text-left">
          <Card label="Reports" value={d.reports} tone={d.reports ? 'brand' : 'slate'} />
        </button>
      </div>
      {prov.PENDING > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm font-semibold text-amber-800 flex items-center justify-between">
          {prov.PENDING} provider profile(s) are waiting for verification.
          <button type="button" onClick={() => goTo('providers')} className="bg-amber-600 text-white px-3 py-1.5 rounded-lg font-bold">
            Review
          </button>
        </div>
      )}
    </div>
  );
}

function Loading() {
  return <div className="py-16 text-center text-slate-400 font-semibold">Loading...</div>;
}

function Empty({ children }) {
  return <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center text-slate-500">{children}</div>;
}

function Providers() {
  const { toast } = useToast();
  const [status, setStatus] = useState('PENDING');
  const [rows, setRows] = useState(null);
  const load = useCallback(() => {
    setRows(null);
    axiosInstance
      .get('/api/admin/services/providers', { params: status ? { status } : {} })
      .then((r) => setRows(r.data?.data || []))
      .catch(() => setRows([]));
  }, [status]);
  useEffect(load, [load]);

  const act = async (p, action) => {
    let body;
    if (action === 'reject' || action === 'suspend') {
      const reason = window.prompt(`Reason to ${action} "${p.displayName}" (shown to the provider):`, '');
      if (reason === null) return;
      body = { reason };
    }
    try {
      await axiosInstance.put(`/api/admin/services/providers/${p.id}/${action}`, body);
      toast.success(`${p.displayName}: ${action} done`);
      load();
    } catch (e) {
      toast.error(errMsg(e, 'Action failed'));
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {['PENDING', 'VERIFIED', 'SUSPENDED', 'REJECTED', ''].map((s) => (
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
      {!rows ? <Loading /> : rows.length === 0 ? <Empty>No providers here.</Empty> : (
        <div className="grid md:grid-cols-2 gap-4">
          {rows.map((p) => (
            <div key={p.id} className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-navy-900">{p.displayName}</h3>
                  <p className="text-sm text-slate-500">
                    {p.categoryName}{p.experienceYears != null ? ` · ${p.experienceYears} yrs` : ''}
                    {p.priceFrom != null ? ` · from ₹${p.priceFrom}` : ''}
                  </p>
                </div>
                <Pill value={p.verificationStatus} />
              </div>
              {p.description && <p className="text-sm text-slate-600 mt-2">{p.description}</p>}
              <div className="text-xs text-slate-500 mt-3 space-y-1">
                {p.phone && <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {p.phone}</p>}
                {p.address && <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {p.address}</p>}
                {p.statusReason && <p className="font-semibold text-slate-600">Note: {p.statusReason}</p>}
                <p>Joined {fmtDate(p.createdAt)}</p>
              </div>
              <div className="flex flex-wrap gap-2 mt-4">
                {p.verificationStatus === 'PENDING' && (
                  <>
                    <Btn onClick={() => act(p, 'verify')} icon={CheckCircle2} tone="green">Verify</Btn>
                    <Btn onClick={() => act(p, 'reject')} icon={XCircle}>Reject</Btn>
                  </>
                )}
                {p.verificationStatus === 'VERIFIED' && <Btn onClick={() => act(p, 'suspend')} icon={PauseCircle}>Suspend</Btn>}
                {(p.verificationStatus === 'SUSPENDED' || p.verificationStatus === 'REJECTED') && (
                  <Btn onClick={() => act(p, 'reinstate')} icon={PlayCircle} tone="green">Reinstate</Btn>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Btn({ onClick, icon: Icon, tone = 'red', children }) {
  const cls = tone === 'green' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-white border border-red-200 text-red-700 hover:bg-red-50';
  return (
    <button type="button" onClick={onClick} className={`inline-flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-lg ${cls}`}>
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
        <div className="bg-white rounded-2xl border border-slate-100 shadow-card-soft overflow-x-auto">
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

const EMPTY_FORM = { id: null, categoryId: '', name: '', address: '', phones: '', verified: false };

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

  useEffect(() => {
    axiosInstance.get('/api/admin/directory/categories').then((r) => setCats(r.data?.data || [])).catch(() => setCats([]));
  }, []);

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
    const body = { categoryId: Number(form.categoryId), name: form.name, address: form.address, phones: form.phones, verified: form.verified };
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
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Address, Raigarh" className={field} aria-label="Address" />
          <input value={form.phones} onChange={(e) => setForm({ ...form, phones: e.target.value })} placeholder="Phone(s), comma separated" className={field} aria-label="Phones" />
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

      {!data ? <Loading /> : data.content.length === 0 ? <Empty>No listings found.</Empty> : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-card-soft overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Address</th>
                <th className="px-4 py-3">Phone</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.content.map((l) => (
                <tr key={l.id} className={l.active ? '' : 'opacity-50'}>
                  <td className="px-4 py-3 font-bold text-navy-900">
                    {l.name}{l.verified && <CheckCircle2 className="inline w-4 h-4 text-emerald-600 ml-1" />}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{l.categoryName}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs max-w-[220px]">{l.address}</td>
                  <td className="px-4 py-3 text-slate-600 text-xs">{l.phones || '-'}</td>
                  <td className="px-4 py-3">{l.active ? <Pill value="ACTIVE" /> : <Pill value="HIDDEN" />}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => setForm({ id: l.id, categoryId: String(l.categoryId), name: l.name, address: l.address || '', phones: l.phones || '', verified: l.verified })}
                      className="p-1.5 rounded-lg hover:bg-slate-100"
                    >
                      <Pencil className="w-4 h-4 text-slate-600" />
                    </button>
                    <button type="button" title={l.active ? 'Hide' : 'Show'} onClick={() => toggle(l)} className="p-1.5 rounded-lg hover:bg-slate-100">
                      {l.active ? <EyeOff className="w-4 h-4 text-red-600" /> : <Eye className="w-4 h-4 text-emerald-600" />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
  const [rows, setRows] = useState(null);
  useEffect(() => {
    axiosInstance.get('/api/admin/reports').then((r) => setRows(r.data?.data || [])).catch(() => setRows([]));
  }, []);
  if (!rows) return <Loading />;
  if (rows.length === 0) return <Empty>No reports. All clear.</Empty>;
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={`${r.kind}-${r.id}`} className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-extrabold text-navy-900">
              {r.kind === 'BLOOD_REQUEST' ? 'Blood request' : 'Service provider'}: {r.targetLabel}
            </p>
            <span className="text-xs text-slate-400">{fmtDate(r.createdAt)}</span>
          </div>
          <p className="text-sm text-slate-600 mt-1">{r.reason || 'No reason given'}</p>
          <p className="text-xs text-slate-400 mt-1">Reporter user #{r.reporterId} · target #{r.targetId}</p>
        </div>
      ))}
    </div>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const [nonce, setNonce] = useState(0);
  const Body = { overview: Overview, providers: Providers, users: UsersTab, requests: Requests, directory: DirectoryAdmin, reports: Reports }[tab];
  return (
    <div className="min-h-screen bg-[#FFF8F8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-navy-900">Admin console</h1>
            <p className="text-slate-500 text-sm mt-1">Verify providers, moderate users and keep blood requests genuine.</p>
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
