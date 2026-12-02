import React, { useEffect, useMemo, useState } from 'react';
import { ImagePlus, X, Loader2, LocateFixed, Send } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { mediaUrl, uploadPhoto } from '../utils/media';

const OTHER = '__other__';
const MAX_PHOTOS = 5;

/** Media id from a "/api/media/<id>" url. */
const idOf = (url) => (url || '').split('/').pop();

/** Turns a listing / submission into form values. */
export function toFormValues(src) {
  if (!src) return null;
  const d = src.details || src;
  const photoIds = d.photoIds || (src.photoUrls || []).map(idOf);
  const logoId = d.logoId || idOf(src.logoUrl);
  return {
    categoryId: d.categoryId ? String(d.categoryId) : '',
    name: d.name || '',
    mohalla: d.mohalla || '',
    address: d.address || '',
    phones: d.phones || d.phone || '',
    whatsapp: d.whatsapp || '',
    hours: d.hours || '',
    description: d.description || '',
    logoId: logoId || '',
    photoIds: photoIds.filter(Boolean),
    latitude: d.latitude ?? null,
    longitude: d.longitude ?? null,
  };
}

const EMPTY = {
  categoryId: '', name: '', mohalla: '', address: '', phones: '', whatsapp: '', hours: '', description: '',
  logoId: '', photoIds: [], latitude: null, longitude: null,
};

/**
 * The "Launch your business" form. Used for a new business, for editing a live one, and for claiming a listing.
 * Everything it sends goes to the admin for approval.
 */
export default function BusinessForm({ initial, submitLabel = 'Send for approval', onSubmit, onCancel }) {
  const [v, setV] = useState(() => ({ ...EMPTY, ...(initial || {}) }));
  const [cats, setCats] = useState([]);
  const [areas, setAreas] = useState([]);
  const [otherArea, setOtherArea] = useState(false);
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    axiosInstance.get('/api/directory/categories', { params: { all: true } }).then((r) => setCats(r.data?.data || [])).catch(() => {});
    axiosInstance.get('/api/directory/localities').then((r) => setAreas(r.data?.data || [])).catch(() => {});
  }, []);

  // A saved area that is not in the list was typed under "Other"
  useEffect(() => {
    if (areas.length && v.mohalla && !areas.some((a) => a.name.toLowerCase() === v.mohalla.toLowerCase())) setOtherArea(true);
  }, [areas]); // eslint-disable-line react-hooks/exhaustive-deps

  const sections = useMemo(() => {
    const map = {};
    cats.forEach((c) => (map[c.section] = map[c.section] || []).push(c));
    Object.values(map).forEach((list) => list.sort((a, b) => a.name.localeCompare(b.name)));
    return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
  }, [cats]);

  const set = (k) => (e) => setV((p) => ({ ...p, [k]: e.target.value }));

  const addPhotos = async (files, kind) => {
    setError('');
    const list = Array.from(files || []);
    if (!list.length) return;
    if (kind === 'photos' && v.photoIds.length + list.length > MAX_PHOTOS) {
      setError(`You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }
    setUploading(kind);
    try {
      for (const f of list) {
        const up = await uploadPhoto(f);
        if (kind === 'logo') setV((p) => ({ ...p, logoId: up.id }));
        else setV((p) => ({ ...p, photoIds: [...p.photoIds, up.id] }));
      }
    } catch (e) {
      setError(e?.response?.data?.message || e.message || 'Photo upload failed. Please try again.');
    } finally {
      setUploading('');
    }
  };

  const locate = () => {
    if (!navigator.geolocation) return setError('Location is not available on this device.');
    navigator.geolocation.getCurrentPosition(
      (pos) => setV((p) => ({ ...p, latitude: +pos.coords.latitude.toFixed(6), longitude: +pos.coords.longitude.toFixed(6) })),
      () => setError('Could not get your location. Allow location access and try again.'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!v.logoId) return setError('Upload your business logo or shop photo.');
    if (!v.photoIds.length) return setError('Add at least one photo of your business.');
    setSaving(true);
    try {
      await onSubmit({
        ...v,
        categoryId: Number(v.categoryId),
        whatsapp: v.whatsapp || null,
      });
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not send. Please check the details and try again.');
    } finally {
      setSaving(false);
    }
  };

  const label = 'block text-sm font-bold text-slate-700 mb-1.5';
  const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100';

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="bf-name">Business name *</label>
          <input id="bf-name" className={input} value={v.name} onChange={set('name')} maxLength={150} required placeholder="e.g. Sharma Electricals" />
        </div>
        <div>
          <label className={label} htmlFor="bf-cat">Category *</label>
          <select id="bf-cat" className={input} value={v.categoryId} onChange={set('categoryId')} required>
            <option value="">Choose a category</option>
            {sections.map(([section, list]) => (
              <optgroup key={section} label={section}>
                {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="bf-area">Mohalla / Area *</label>
          <select
            id="bf-area"
            className={input}
            value={otherArea ? OTHER : v.mohalla}
            onChange={(e) => {
              if (e.target.value === OTHER) { setOtherArea(true); setV((p) => ({ ...p, mohalla: '' })); }
              else { setOtherArea(false); setV((p) => ({ ...p, mohalla: e.target.value })); }
            }}
            required
          >
            <option value="">Choose your area</option>
            {areas.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
            <option value={OTHER}>Other (type it)</option>
          </select>
          {otherArea && (
            <input className={`${input} mt-2`} value={v.mohalla} onChange={set('mohalla')} maxLength={80} required placeholder="Type your mohalla / area" />
          )}
        </div>
        <div className="sm:col-span-2">
          <label className={label} htmlFor="bf-address">Full address *</label>
          <input id="bf-address" className={input} value={v.address} onChange={set('address')} maxLength={255} required placeholder="Shop no., building, street, landmark" />
        </div>
        <div>
          <label className={label} htmlFor="bf-phone">Phone number(s) *</label>
          <input id="bf-phone" className={input} value={v.phones} onChange={set('phones')} maxLength={120} required inputMode="tel" placeholder="98xxxxxxxx, 07762-xxxxxx" />
        </div>
        <div>
          <label className={label} htmlFor="bf-wa">WhatsApp number</label>
          <input id="bf-wa" className={input} value={v.whatsapp} onChange={set('whatsapp')} maxLength={20} inputMode="tel" placeholder="10-digit mobile" />
        </div>
        <div className="sm:col-span-2">
          <label className={label} htmlFor="bf-hours">Timing</label>
          <input id="bf-hours" className={input} value={v.hours} onChange={set('hours')} maxLength={120} placeholder="e.g. 10 AM - 9 PM, Sunday closed" />
        </div>
        <div className="sm:col-span-2">
          <label className={label} htmlFor="bf-desc">About your business</label>
          <textarea id="bf-desc" className={`${input} min-h-[96px]`} value={v.description} onChange={set('description')} maxLength={1500}
            placeholder="What you offer, brands, home visits, experience..." />
        </div>
      </div>

      {/* Logo */}
      <div>
        <p className={label}>Logo or shop front photo *</p>
        <div className="flex items-center gap-4">
          {v.logoId ? (
            <div className="relative">
              <img src={mediaUrl(`/api/media/${v.logoId}`)} alt="Logo" className="w-24 h-24 rounded-2xl object-cover border border-slate-200" />
              <button type="button" onClick={() => setV((p) => ({ ...p, logoId: '' }))} aria-label="Remove logo"
                className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white border shadow flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
          ) : (
            <label className="w-24 h-24 rounded-2xl border-2 border-dashed border-slate-300 hover:border-brand-400 flex flex-col items-center justify-center text-slate-500 cursor-pointer text-xs font-bold">
              {uploading === 'logo' ? <Loader2 className="w-6 h-6 animate-spin" /> : <><ImagePlus className="w-6 h-6 mb-1" />Add logo</>}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => addPhotos(e.target.files, 'logo')} disabled={!!uploading} />
            </label>
          )}
          <p className="text-xs text-slate-500">Square photo works best.</p>
        </div>
      </div>

      {/* Photos */}
      <div>
        <p className={label}>Business photos * <span className="font-medium text-slate-400">(1 to {MAX_PHOTOS})</span></p>
        <div className="flex flex-wrap gap-3">
          {v.photoIds.map((id) => (
            <div key={id} className="relative">
              <img src={mediaUrl(`/api/media/${id}`)} alt="Business" className="w-28 h-24 rounded-xl object-cover border border-slate-200" />
              <button type="button" onClick={() => setV((p) => ({ ...p, photoIds: p.photoIds.filter((x) => x !== id) }))} aria-label="Remove photo"
                className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white border shadow flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
          ))}
          {v.photoIds.length < MAX_PHOTOS && (
            <label className="w-28 h-24 rounded-xl border-2 border-dashed border-slate-300 hover:border-brand-400 flex flex-col items-center justify-center text-slate-500 cursor-pointer text-xs font-bold">
              {uploading === 'photos' ? <Loader2 className="w-6 h-6 animate-spin" /> : <><ImagePlus className="w-6 h-6 mb-1" />Add photos</>}
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => addPhotos(e.target.files, 'photos')} disabled={!!uploading} />
            </label>
          )}
        </div>
      </div>

      {/* Location */}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={locate} className="inline-flex items-center gap-2 border border-slate-200 bg-white hover:bg-slate-50 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700">
          <LocateFixed className="w-4 h-4" /> {v.latitude ? 'Update map location' : 'Add map location (stand at your shop)'}
        </button>
        {v.latitude && (
          <span className="text-xs text-emerald-700 font-semibold">
            Location added ✓ <button type="button" className="underline ml-1 text-slate-500" onClick={() => setV((p) => ({ ...p, latitude: null, longitude: null }))}>remove</button>
          </span>
        )}
      </div>

      {error && <p className="text-sm font-semibold text-red-600" role="alert">{error}</p>}

      <div className="flex flex-wrap gap-3 pt-2">
        <button type="submit" disabled={saving || !!uploading}
          className="inline-flex items-center gap-2 bg-brand-700 hover:bg-brand-800 disabled:opacity-60 text-white font-bold px-6 py-3 rounded-xl">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="px-5 py-3 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50">Cancel</button>
        )}
      </div>
      <p className="text-xs text-slate-500">The admin checks every business before it appears in the directory, usually within a day.</p>
    </form>
  );
}
