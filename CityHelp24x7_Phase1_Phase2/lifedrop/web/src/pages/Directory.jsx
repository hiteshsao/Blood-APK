import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search, Phone, MapPin, MessageCircle, LogIn, Wrench, GraduationCap, Stethoscope, Briefcase, Car,
  UtensilsCrossed, Users, Store, CheckCircle2, BookOpen,
} from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import Reveal from '../components/Reveal';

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
const isMobile = (n) => /^[6-9]\d{9}$/.test(n || '');

/** Raigarh City Directory: categories are public, listings (with numbers) need sign-in. */
export default function Directory() {
  const { isAuthenticated } = useAuth();
  const [params, setParams] = useSearchParams();
  const categoryId = params.get('category') || '';
  const query = params.get('q') || '';
  const [q, setQ] = useState(query);
  const [cats, setCats] = useState([]);
  const [data, setData] = useState(null);
  const [page, setPage] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    axiosInstance.get('/api/directory/categories').then((r) => setCats(r.data?.data || [])).catch(() => setCats([]));
  }, []);

  const browsing = !categoryId && !query;
  const activeCat = cats.find((c) => String(c.id) === categoryId);

  useEffect(() => {
    if (browsing || !isAuthenticated) return;
    setData(null);
    setError('');
    axiosInstance
      .get('/api/directory/listings', { params: { page, size: 30, ...(categoryId ? { categoryId } : {}), ...(query ? { q: query } : {}) } })
      .then((r) => setData(r.data?.data))
      .catch((e) => setError(e?.response?.data?.message || 'Could not load listings.'));
  }, [browsing, isAuthenticated, categoryId, query, page]);

  const sections = useMemo(() => {
    const map = {};
    cats.forEach((c) => (map[c.section] = map[c.section] || []).push(c));
    return Object.entries(map).sort((a, b) => b[1].reduce((s, c) => s + c.count, 0) - a[1].reduce((s, c) => s + c.count, 0));
  }, [cats]);
  const total = cats.reduce((s, c) => s + c.count, 0);

  const go = (next) => {
    setPage(0);
    const p = new URLSearchParams();
    if (next.category) p.set('category', next.category);
    if (next.q) p.set('q', next.q);
    setParams(p);
  };

  return (
    <div className="min-h-screen bg-[#FFF8F8]">
      <section className="bg-gradient-brand text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="animate-fade-up text-red-100 font-bold text-sm uppercase tracking-wider flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> Raigarh, Chhattisgarh
          </p>
          <h1 className="animate-fade-up text-3xl sm:text-5xl font-extrabold tracking-tight mt-2">City Directory</h1>
          <p className="animate-fade-up text-red-100 mt-2" style={{ animationDelay: '100ms' }}>
            {total ? `${total} local businesses, schools and professionals. One tap to call.` : 'Local businesses and professionals near you.'}
          </p>
          <form
            onSubmit={(e) => { e.preventDefault(); go({ q: q.trim(), category: categoryId }); }}
            className="animate-fade-up mt-6 max-w-xl flex items-center bg-white rounded-2xl p-1.5"
            style={{ animationDelay: '200ms' }}
          >
            <Search className="w-5 h-5 text-slate-400 ml-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search plumber, school, CA, hospital..."
              className="flex-1 min-w-0 px-3 py-2.5 text-slate-800 outline-none bg-transparent font-medium" aria-label="Search directory" />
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
              {activeCat ? activeCat.name : 'Search'}{query ? `: "${query}"` : ''}
            </h2>
          </div>
        )}

        {browsing ? (
          <div className="space-y-8">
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
              Listings come from the Raigarh city directory. Please call to confirm details before visiting.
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
            {[0, 1, 2].map((i) => <div key={i} className="h-40 bg-white rounded-2xl border border-slate-100 animate-pulse" />)}
          </div>
        ) : data.content.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center text-slate-500">Nothing found. Try another word.</div>
        ) : (
          <>
            <p className="text-sm font-semibold text-slate-500 mb-3">{data.totalElements} result(s)</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.content.map((l, i) => (
                <Reveal key={l.id} delay={(i % 6) * 50} className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-5 flex flex-col">
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 font-extrabold flex items-center justify-center shrink-0">
                      {(l.name || '?').replace(/^(Mr\.|Dr\.)\s*/i, '').charAt(0)}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-navy-900 leading-snug flex items-center gap-1">
                        {l.name} {l.verified && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </h3>
                      <p className="text-xs text-slate-500">{l.categoryName}</p>
                    </div>
                  </div>
                  {l.address && <p className="text-sm text-slate-600 mt-3 flex gap-1.5"><MapPin className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />{l.address}</p>}
                  <div className="flex flex-wrap gap-2 mt-auto pt-4">
                    {l.phone ? (
                      <>
                        <a href={`tel:${l.phone}`} className="inline-flex items-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white text-sm font-bold px-3 py-2 rounded-lg">
                          <Phone className="w-4 h-4" /> {l.phone}
                        </a>
                        {isMobile(l.phone) && (
                          <a href={`https://wa.me/91${l.phone}`} target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-sm font-bold px-3 py-2 rounded-lg">
                            <MessageCircle className="w-4 h-4" /> WhatsApp
                          </a>
                        )}
                      </>
                    ) : <span className="text-xs text-slate-400">No phone number listed</span>}
                  </div>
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
    </div>
  );
}
