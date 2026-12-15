import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search, Phone, MapPin, MessageCircle, LogIn, Wrench, GraduationCap, Stethoscope, Briefcase, Car,
  UtensilsCrossed, Users, Store, BadgeCheck, BookOpen, Navigation, Share2, Clock, X, Star, ArrowRight,
  Heart, Tag, Globe, MessagesSquare, LocateFixed, History, ChevronRight,
} from 'lucide-react';
import { directoryApi, errorText } from '../api/directoryApi';
import { RatingBadge, InstagramIcon } from '../components/directory/Stars';
import ReviewsSection from '../components/directory/ReviewsSection';
import EnquiryModal from '../components/directory/EnquiryModal';
import axiosInstance from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Reveal from '../components/Reveal';
import { mediaUrl, trackListing } from '../utils/media';

const SECTION_ICON = {
  'Home Services': Wrench,
  Education: GraduationCap,
  Health: Stethoscope,
  Professionals: Briefcase,
  'Travel & Transport': Car,
  'Events & Food': UtensilsCrossed,
  Community: Users,
  'Shops & More': Store,
};
const FILTERS = [
  { key: 'nearMe', label: 'Near me', icon: LocateFixed },
  { key: 'topRated', label: 'Top rated', icon: Star },
  { key: 'fourPlus', label: '4★ & above' },
  { key: 'openNow', label: 'Open now' },
  { key: 'verified', label: 'Verified', icon: BadgeCheck },
];
const RECENT_KEY = 'dir_recent_searches';
const readRecent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; } };
const pushRecent = (term) => {
  const t = (term || '').trim();
  if (!t) return;
  const next = [t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
};
const isMobile = (n) => /^[6-9]\d{9}$/.test(n || '');
const waNumber = (l) => l.whatsapp || (isMobile(l.phone) ? l.phone : null);
const mapsUrl = (l) => (l.latitude != null
  ? `https://www.google.com/maps/search/?api=1&query=${l.latitude},${l.longitude}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.name}, ${l.address || l.mohalla || ''}, Raigarh`)}`);

/** Raigarh City Directory: categories and areas are public, listings (with numbers) need sign-in. */
export default function Directory() {
  const { isAuthenticated } = useAuth();
  const [params, setParams] = useSearchParams();
  const categoryId = params.get('category') || '';
  const query = params.get('q') || '';
  const mohalla = params.get('area') || '';
  const openId = params.get('listing');
  const [q, setQ] = useState(query);
  const [cats, setCats] = useState([]);
  const [areas, setAreas] = useState([]);
  const [data, setData] = useState(null);
  const [page, setPage] = useState(0);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({});
  const [pos, setPos] = useState(null);
  const [locMsg, setLocMsg] = useState('');
  const [suggest, setSuggest] = useState(null);
  const [focus, setFocus] = useState(false);
  const [recent, setRecent] = useState(readRecent);
  const [enquiry, setEnquiry] = useState(null);

  useEffect(() => {
    const term = q.trim();
    if (!isAuthenticated || term.length < 2 || term === query) { setSuggest(null); return undefined; }
    const t = setTimeout(() => { directoryApi.suggest(term).then(setSuggest).catch(() => setSuggest(null)); }, 250);
    return () => clearTimeout(t);
  }, [q, query, isAuthenticated]);

  const toggleFilter = (key) => {
    setPage(0);
    if (key === 'nearMe' && !filters.nearMe) {
      if (!navigator.geolocation) { setLocMsg('Your browser cannot share location.'); return; }
      setLocMsg('Finding your location...');
      navigator.geolocation.getCurrentPosition(
        (p) => { setPos({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocMsg(''); setFilters((f) => ({ ...f, nearMe: true, topRated: false })); },
        () => setLocMsg('Allow location in your browser to see businesses near you.'),
        { timeout: 10000 },
      );
      return;
    }
    setFilters((f) => {
      const next = { ...f, [key]: !f[key] };
      if (key === 'topRated' && next.topRated) next.nearMe = false;
      if (key === 'nearMe' && next.nearMe) next.topRated = false;
      return next;
    });
  };

  useEffect(() => {
    axiosInstance.get('/api/directory/categories').then((r) => setCats(r.data?.data || [])).catch(() => setCats([]));
    axiosInstance.get('/api/directory/localities').then((r) => setAreas(r.data?.data || [])).catch(() => setAreas([]));
  }, []);
  useEffect(() => setQ(query), [query]);

  const browsing = !categoryId && !query && !mohalla;
  const activeCat = cats.find((c) => String(c.id) === categoryId);

  useEffect(() => {
    if (browsing || !isAuthenticated) return;
    setData(null);
    setError('');
    axiosInstance
      .get('/api/directory/listings', {
        params: {
          page, size: 30, ...(categoryId ? { categoryId } : {}), ...(query ? { q: query } : {}), ...(mohalla ? { mohalla } : {}),
          ...(filters.nearMe && pos ? { lat: pos.lat, lng: pos.lng, sort: 'distance' } : {}),
          ...(filters.topRated ? { sort: 'rating' } : {}),
          ...(filters.fourPlus ? { minRating: 4 } : {}),
          ...(filters.openNow ? { openNow: true } : {}),
          ...(filters.verified ? { verified: true } : {}),
        },
      })
      .then((r) => setData(r.data?.data))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load listings.'));
  }, [browsing, isAuthenticated, categoryId, query, mohalla, page, filters, pos]);

  const sections = useMemo(() => {
    const map = {};
    cats.forEach((c) => (map[c.section] = map[c.section] || []).push(c));
    return Object.entries(map).sort((a, b) => b[1].reduce((s, c) => s + c.count, 0) - a[1].reduce((s, c) => s + c.count, 0));
  }, [cats]);
  const total = cats.reduce((s, c) => s + c.count, 0);

  const go = (next) => {
    setPage(0);
    setSuggest(null);
    setFocus(false);
    if (next.q) { pushRecent(next.q); setRecent(readRecent()); }
    const p = new URLSearchParams();
    if (next.category) p.set('category', next.category);
    if (next.q) p.set('q', next.q);
    if (next.area) p.set('area', next.area);
    setParams(p);
  };
  const openListing = (id) => {
    const p = new URLSearchParams(params);
    if (id) p.set('listing', id); else p.delete('listing');
    setParams(p, { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#FFF8F8]">
      <section className="bg-gradient-brand text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center justify-between gap-3">
            <p className="animate-fade-up text-red-100 font-bold text-sm uppercase tracking-wider flex items-center gap-2">
              <BookOpen className="w-4 h-4" /> Raigarh, Chhattisgarh
            </p>
            {isAuthenticated && (
              <Link to="/directory/saved" className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 border border-white/25 rounded-full px-3.5 py-1.5 text-sm font-bold">
                <Heart className="w-4 h-4" /> Saved
              </Link>
            )}
          </div>
          <h1 className="animate-fade-up text-3xl sm:text-5xl font-extrabold tracking-tight mt-2">City Directory</h1>
          <p className="animate-fade-up text-red-100 mt-2" style={{ animationDelay: '100ms' }}>
            {total ? `${total} local businesses, services, schools and professionals. Call them directly.` : 'Local businesses and professionals near you.'}
          </p>
          <form
            onSubmit={(e) => { e.preventDefault(); go({ q: q.trim(), category: categoryId, area: mohalla }); }}
            className="animate-fade-up mt-6 max-w-2xl flex flex-col sm:flex-row gap-2 bg-white rounded-2xl p-1.5 relative z-20"
            style={{ animationDelay: '200ms' }}
          >
            <div className="flex items-center flex-1 min-w-0 relative">
              <Search className="w-5 h-5 text-slate-400 ml-3 shrink-0" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search plumber, school, doctor, shop..."
                onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} autoComplete="off"
                className="flex-1 min-w-0 px-3 py-2.5 text-slate-800 outline-none bg-transparent font-medium" aria-label="Search directory" />
              {focus && (suggest || (!q.trim() && recent.length > 0)) && (
                <div className="absolute left-0 right-0 sm:-right-60 top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 text-slate-800 max-h-80 overflow-y-auto">
                  {!q.trim() ? (
                    <>
                      <p className="px-4 py-1 text-[11px] font-black uppercase tracking-wider text-slate-400">Recent searches</p>
                      {recent.map((r) => (
                        <button key={r} type="button" onMouseDown={() => { setQ(r); go({ q: r, area: mohalla }); }}
                          className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center gap-2 text-sm font-semibold"><History className="w-4 h-4 text-slate-400" />{r}</button>
                      ))}
                    </>
                  ) : (
                    <>
                      {suggest.categories.map((c) => (
                        <button key={`c${c.id}`} type="button" onMouseDown={() => { setQ(''); go({ category: String(c.id), area: mohalla }); }}
                          className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center gap-2 text-sm font-bold">
                          <Store className="w-4 h-4 text-brand-700" />{c.name}<span className="ml-auto text-xs text-slate-400">{c.count}</span>
                        </button>
                      ))}
                      {suggest.listings.map((x) => (
                        <button key={`l${x.id}`} type="button" onMouseDown={() => openListing(x.id)}
                          className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center gap-2 text-sm">
                          <MapPin className="w-4 h-4 text-slate-400" /><span className="font-semibold">{x.name}</span>
                          <span className="ml-auto text-xs text-slate-400 truncate">{[x.categoryName, x.mohalla].filter(Boolean).join(' · ')}</span>
                        </button>
                      ))}
                      {suggest.areas.map((a) => (
                        <button key={`a${a}`} type="button" onMouseDown={() => go({ q: query, category: categoryId, area: a })}
                          className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center gap-2 text-sm"><Navigation className="w-4 h-4 text-slate-400" />Area: <b>{a}</b></button>
                      ))}
                      <button type="button" onMouseDown={() => go({ q: q.trim(), category: categoryId, area: mohalla })}
                        className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center gap-2 text-sm text-brand-700 font-bold"><Search className="w-4 h-4" />Search "{q.trim()}"</button>
                    </>
                  )}
                </div>
              )}
            </div>
            <select value={mohalla} onChange={(e) => go({ q: query, category: categoryId, area: e.target.value })}
              className="sm:w-48 px-3 py-2.5 rounded-xl bg-slate-50 text-slate-700 font-semibold outline-none" aria-label="Filter by area name">
              <option value="">All areas</option>
              {areas.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
            </select>
            <button type="submit" className="bg-brand-700 hover:bg-brand-800 text-white font-bold px-5 py-2.5 rounded-xl">Search</button>
          </form>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {!browsing && (
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <button type="button" onClick={() => { setQ(''); go({}); }} className="text-sm font-bold text-brand-700 hover:text-brand-800">
              ← All categories
            </button>
            <h2 className="text-xl font-extrabold text-navy-900">
              {activeCat ? activeCat.name : query ? `"${query}"` : 'Businesses'}{mohalla ? ` in ${mohalla}` : ''}
            </h2>
          </div>
        )}

        {!browsing && isAuthenticated && (
          <div className="mb-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {FILTERS.map(({ key, label, icon: Icon }) => (
                <button key={key} type="button" onClick={() => toggleFilter(key)} aria-pressed={!!filters[key]}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold border transition-colors ${filters[key] ? 'bg-brand-700 border-brand-700 text-white' : 'bg-white border-brand-100 text-slate-700 hover:border-brand-300'}`}>
                  {Icon && <Icon className="w-3.5 h-3.5" />}{label}
                </button>
              ))}
            </div>
            {locMsg && <p className="text-sm font-semibold text-brand-700">{locMsg}</p>}
            {activeCat && (
              <button type="button" onClick={() => setEnquiry({ categoryId: activeCat.id, title: activeCat.name })}
                className="w-full text-left rounded-2xl bg-gradient-to-r from-navy-900 to-navy-800 text-white p-4 sm:p-5 flex items-center gap-4 hover:shadow-lg transition-shadow">
                <span className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0"><MessagesSquare className="w-5 h-5" /></span>
                <span className="flex-1">
                  <span className="block font-extrabold text-lg">Get best price</span>
                  <span className="block text-sm text-slate-300">Tell {activeCat.name} businesses what you need. They will call you.</span>
                </span>
                <ChevronRight className="w-5 h-5 shrink-0" />
              </button>
            )}
          </div>
        )}

        {browsing ? (
          <div className="space-y-8">
            <LaunchBanner isAuthenticated={isAuthenticated} />
            {sections.map(([section, list], i) => {
              const Icon = SECTION_ICON[section] || Store;
              return (
                <Reveal key={section} delay={i * 60}>
                  <h3 className="flex items-center gap-2 text-lg font-extrabold text-navy-900 mb-3">
                    <span className="w-9 h-9 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center"><Icon className="w-5 h-5" /></span>
                    {section}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {list.map((c) => (
                      <button key={c.id} type="button" onClick={() => go({ category: String(c.id) })}
                        className="flex items-center gap-2 bg-white border border-brand-100 hover:border-brand-300 rounded-full px-4 py-2 text-sm font-bold text-slate-700">
                        {c.name}
                        <span className="text-xs bg-brand-50 text-brand-700 rounded-md px-1.5">{c.count}</span>
                      </button>
                    ))}
                  </div>
                </Reveal>
              );
            })}
            <p className="text-xs text-slate-500">
              Most listings come from the Raigarh city directory. Businesses with the Verified badge were checked by the admin.
              Please call to confirm details before visiting.
            </p>
          </div>
        ) : !isAuthenticated ? (
          <div className="bg-white rounded-3xl border border-slate-100 shadow-card-soft p-8 text-center max-w-xl mx-auto">
            <h2 className="text-2xl font-extrabold text-navy-900">Sign in to see numbers</h2>
            <p className="text-slate-500 mt-2">Free account. Phone numbers are shown to signed-in users only, to keep them safe from spam.</p>
            <div className="flex justify-center gap-3 mt-6">
              <Link to="/login" className="bg-brand-700 hover:bg-brand-800 text-white font-bold px-5 py-3 rounded-xl flex items-center gap-2"><LogIn className="w-4 h-4" /> Sign in</Link>
              <Link to="/register" className="border-2 border-brand-700 text-brand-700 font-bold px-5 py-3 rounded-xl">Create account</Link>
            </div>
          </div>
        ) : error ? (
          <p className="text-red-600 font-semibold">{error}</p>
        ) : !data ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => <div key={i} className="h-48 bg-white rounded-2xl border border-slate-100 animate-pulse" />)}
          </div>
        ) : data.content.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center text-slate-500">Nothing found. Try another word or area.</div>
        ) : (
          <>
            <p className="text-sm font-semibold text-slate-500 mb-3">{data.totalElements} result(s)</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.content.map((l, i) => (
                <Reveal key={l.id} delay={(i % 6) * 50}>
                  <ListingCard l={l} onOpen={() => openListing(l.id)} />
                </Reveal>
              ))}
            </div>
            {data.totalPages > 1 && (
              <div className="flex justify-center gap-2 mt-8">
                <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border bg-white font-bold disabled:opacity-40">Prev</button>
                <span className="px-3 py-2 text-sm text-slate-500">Page {page + 1} of {data.totalPages}</span>
                <button type="button" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border bg-white font-bold disabled:opacity-40">Next</button>
              </div>
            )}
          </>
        )}
      </div>

      {openId && isAuthenticated && (
        <ListingModal id={openId} onClose={() => openListing(null)}
          onEnquire={(l) => setEnquiry({ listingId: l.id, title: l.name })} />
      )}
      {enquiry && <EnquiryModal {...enquiry} areas={areas} startArea={mohalla} onClose={() => setEnquiry(null)} />}
    </div>
  );
}

function LaunchBanner({ isAuthenticated }) {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-navy-900 to-navy-800 text-white p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
      <div className="flex items-start gap-3">
        <span className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0"><Store className="w-6 h-6" /></span>
        <div>
          <p className="text-lg font-extrabold">Own a business in Raigarh?</p>
          <p className="text-slate-300 text-sm">Add it free with photos, timing and WhatsApp. Live after admin approval.</p>
        </div>
      </div>
      <Link to={isAuthenticated ? '/business' : '/register'} className="bg-white text-navy-900 font-bold px-5 py-2.5 rounded-xl inline-flex items-center gap-2 shrink-0">
        Launch your business <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}

function ContactButtons({ l, compact }) {
  const wa = waNumber(l);
  const btn = compact ? 'px-3 py-2 text-sm' : 'px-4 py-2.5';
  if (!l.phone && !wa) return <span className="text-xs text-slate-400">No phone number listed</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {l.phone && (
        <a href={`tel:${l.phone}`} onClick={(e) => { e.stopPropagation(); trackListing(l.id, 'CALL'); }}
          className={`inline-flex items-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-lg ${btn}`}>
          <Phone className="w-4 h-4" /> {compact ? 'Call' : l.phone}
        </a>
      )}
      {wa && (
        <a href={`https://wa.me/91${wa}`} target="_blank" rel="noreferrer" onClick={(e) => { e.stopPropagation(); trackListing(l.id, 'WHATSAPP'); }}
          className={`inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg ${btn}`}>
          <MessageCircle className="w-4 h-4" /> WhatsApp
        </a>
      )}
    </div>
  );
}

function ListingCard({ l, onOpen }) {
  const cover = l.photoUrls?.[0] || l.logoUrl;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}
      className="bg-white rounded-2xl border border-slate-100 shadow-card-soft overflow-hidden flex flex-col h-full cursor-pointer hover:border-brand-200 transition-colors"
    >
      {cover && <img src={mediaUrl(cover)} alt="" loading="lazy" className="w-full h-36 object-cover" />}
      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-start gap-3">
          {l.logoUrl ? (
            <img src={mediaUrl(l.logoUrl)} alt="" className="w-11 h-11 rounded-xl object-cover border shrink-0" />
          ) : (
            <span className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 font-extrabold flex items-center justify-center shrink-0">
              {(l.name || '?').replace(/^(Mr\.|Dr\.)\s*/i, '').charAt(0)}
            </span>
          )}
          <div className="min-w-0">
            <h3 className="font-extrabold text-navy-900 leading-snug flex items-center gap-1">
              {l.name} {l.verified && <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-label="Verified" />}
            </h3>
            <p className="text-xs text-slate-500">{l.categoryName}{l.mohalla ? ` • ${l.mohalla}` : ''}</p>
            <div className="flex items-center gap-2 mt-1">
              <RatingBadge l={l} />
              {l.distanceKm != null && <span className="text-xs font-bold text-sky-700">{l.distanceKm < 1 ? `${Math.round(l.distanceKm * 1000)} m` : `${l.distanceKm.toFixed(1)} km`} away</span>}
            </div>
          </div>
          {l.featured && <span className="ml-auto text-[10px] font-black uppercase bg-amber-100 text-amber-800 rounded-md px-1.5 py-0.5 flex items-center gap-0.5 shrink-0"><Star className="w-3 h-3" />Top</span>}
        </div>
        {l.offer && <p className="mt-3 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5"><Tag className="w-3.5 h-3.5 shrink-0" />{l.offer}</p>}
        {l.address && <p className="text-sm text-slate-600 mt-3 flex gap-1.5"><MapPin className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />{l.address}</p>}
        {l.claimed && (
          <p className={`text-xs font-bold mt-2 ${l.openNow ? 'text-emerald-700' : 'text-slate-500'}`}>{l.openNow ? '● Open now' : '● Closed now'}</p>
        )}
        <div className="mt-auto pt-4"><ContactButtons l={l} compact /></div>
      </div>
    </div>
  );
}

function ListingModal({ id, onClose, onEnquire }) {
  const { toast } = useToast();
  const [l, setL] = useState(null);
  const [err, setErr] = useState('');
  const [photo, setPhoto] = useState(0);
  const [me, setMe] = useState({ favorite: false, owner: false });

  const reload = () => axiosInstance.get(`/api/directory/listings/${id}`).then((r) => setL(r.data?.data)).catch(() => setErr('This listing is not available.'));
  useEffect(() => {
    setL(null);
    setErr('');
    reload();
    directoryApi.listingMe(id).then((m) => m && setMe(m)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const toggleFav = async () => {
    const next = !me.favorite;
    setMe((m) => ({ ...m, favorite: next }));
    try {
      await directoryApi.setFavorite(l.id, next);
      toast.success(next ? 'Saved' : 'Removed from saved');
    } catch (e) {
      setMe((m) => ({ ...m, favorite: !next }));
      toast.error(errorText(e, 'Could not save'));
    }
  };
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const share = async () => {
    const url = `${window.location.origin}/directory?listing=${l.id}`;
    const text = `${l.name} (${l.categoryName}), ${l.mohalla || 'Raigarh'}. Phone: ${l.phone || '-'}`;
    trackListing(l.id, 'SHARE');
    try {
      if (navigator.share) await navigator.share({ title: l.name, text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); toast.success('Link copied'); }
    } catch { /* user cancelled */ }
  };

  const photos = l ? [...(l.photoUrls || [])] : [];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-6" onClick={onClose} role="presentation">
      <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl" onClick={(e) => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-label={l?.name || 'Business'}>
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur flex justify-end gap-1 p-3 border-b border-slate-100">
          {l && !me.owner && (
            <button type="button" onClick={toggleFav} aria-pressed={me.favorite}
              className="h-9 px-3 rounded-full hover:bg-slate-100 flex items-center gap-1.5 text-sm font-bold text-slate-700" aria-label={me.favorite ? 'Remove from saved' : 'Save'}>
              <Heart className={`w-5 h-5 ${me.favorite ? 'fill-brand-600 text-brand-600' : ''}`} /> {me.favorite ? 'Saved' : 'Save'}
            </button>
          )}
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
        {err && <p className="p-6 text-red-600 font-semibold">{err}</p>}
        {!l && !err && <div className="h-72 animate-pulse bg-slate-50" />}
        {l && (
          <div className="p-6 space-y-5">
            {photos.length > 0 && (
              <div>
                <img src={mediaUrl(photos[photo])} alt={l.name} className="w-full h-64 object-cover rounded-2xl" />
                {photos.length > 1 && (
                  <div className="flex gap-2 mt-2 overflow-x-auto">
                    {photos.map((u, i) => (
                      <button key={u} type="button" onClick={() => setPhoto(i)} className={`shrink-0 rounded-lg overflow-hidden border-2 ${i === photo ? 'border-brand-600' : 'border-transparent'}`}>
                        <img src={mediaUrl(u)} alt="" className="w-20 h-14 object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="flex items-start gap-4">
              {l.logoUrl && <img src={mediaUrl(l.logoUrl)} alt="" className="w-16 h-16 rounded-2xl object-cover border shrink-0" />}
              <div className="min-w-0">
                <h2 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
                  {l.name} {l.verified && <BadgeCheck className="w-6 h-6 text-emerald-600" aria-label="Verified" />}
                </h2>
                <p className="text-sm text-slate-500">{l.categoryName}{l.mohalla ? ` • ${l.mohalla}` : ''}</p>
                <div className="flex items-center gap-2 mt-1">
                  <RatingBadge l={l} />
                  {l.claimed && <span className={`text-sm font-bold ${l.openNow ? 'text-emerald-700' : 'text-slate-500'}`}>{l.openNow ? '● Open now' : '● Closed now'}</span>}
                </div>
              </div>
            </div>
            {l.offer && (
              <p className="font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2"><Tag className="w-4 h-4 shrink-0" />{l.offer}</p>
            )}
            {l.description && <p className="text-slate-700 whitespace-pre-line">{l.description}</p>}
            <div className="space-y-2 text-sm text-slate-700">
              {l.address && <p className="flex gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />{l.address}</p>}
              {l.hours && <p className="flex gap-2"><Clock className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />{l.hours}</p>}
              {l.phones && l.phones !== l.phone && <p className="flex gap-2"><Phone className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />{l.phones}</p>}
              {l.instagram && (
                <a href={`https://www.instagram.com/${encodeURIComponent(l.instagram)}/`} target="_blank" rel="noreferrer noopener"
                  className="flex gap-2 font-semibold text-brand-700 hover:underline w-fit"><InstagramIcon className="w-4 h-4 mt-0.5 shrink-0" />@{l.instagram}</a>
              )}
              {l.website && /^https?:\/\//i.test(l.website) && (
                <a href={l.website} target="_blank" rel="noreferrer noopener nofollow"
                  className="flex gap-2 font-semibold text-brand-700 hover:underline w-fit break-all"><Globe className="w-4 h-4 mt-0.5 shrink-0" />{l.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}</a>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <ContactButtons l={l} />
              <a href={mapsUrl(l)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold rounded-lg px-4 py-2.5">
                <Navigation className="w-4 h-4" /> Directions
              </a>
              <button type="button" onClick={share} className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg px-4 py-2.5">
                <Share2 className="w-4 h-4" /> Share
              </button>
            </div>
            {l.claimed && !me.owner && (
              <button type="button" onClick={() => onEnquire(l)}
                className="w-full rounded-2xl bg-navy-900 hover:bg-navy-800 text-white font-extrabold py-3.5 inline-flex items-center justify-center gap-2">
                <MessagesSquare className="w-5 h-5" /> Get best price from this business
              </button>
            )}
            <ReviewsSection listingId={l.id} isOwner={me.owner} onChanged={reload} />
            {!l.claimed && (
              <div className="border-t border-slate-100 pt-4 text-sm text-slate-600 flex flex-wrap items-center gap-2 justify-between">
                <span>Is this your business? Add photos, timing and WhatsApp.</span>
                <Link to={`/business?claim=${l.id}`} className="font-bold text-brand-700">Claim this business →</Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
