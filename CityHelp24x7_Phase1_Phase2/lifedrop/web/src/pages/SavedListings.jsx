import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessagesSquare, ChevronRight, ArrowLeft } from 'lucide-react';
import { directoryApi, errorText, timeAgo } from '../api/directoryApi';
import { RatingBadge } from '../components/directory/Stars';

/** The user's saved businesses and the "Get best price" enquiries they sent. */
export default function SavedListings() {
  const [tab, setTab] = useState('saved');
  const [saved, setSaved] = useState(null);
  const [enquiries, setEnquiries] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([directoryApi.favorites(), directoryApi.myEnquiries()])
      .then(([s, e]) => { setSaved(s); setEnquiries(e); })
      .catch((e) => setError(errorText(e, 'Could not load.')));
  }, []);

  const list = tab === 'saved' ? saved : enquiries;

  return (
    <div className="min-h-screen bg-[#FFF8F8]">
      <section className="bg-gradient-brand text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <Link to="/directory" className="text-red-100 hover:text-white text-sm font-bold inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> City Directory</Link>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-2">Saved</h1>
          <p className="text-red-100 mt-1">Businesses you saved and the enquiries you sent.</p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="inline-flex rounded-2xl bg-white border border-slate-200 p-1 mb-6">
          {[['saved', 'Saved businesses', Heart], ['enquiries', 'My enquiries', MessagesSquare]].map(([k, label, Icon]) => (
            <button key={k} type="button" onClick={() => setTab(k)}
              className={`px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 ${tab === k ? 'bg-brand-700 text-white' : 'text-slate-600 hover:text-slate-900'}`}>
              <Icon className="w-4 h-4" />{label}
            </button>
          ))}
        </div>

        {error && <p className="text-red-600 font-semibold">{error}</p>}
        {!list && !error && <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-20 bg-white rounded-2xl border animate-pulse" />)}</div>}
        {list && list.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center text-slate-500">
            {tab === 'saved' ? 'Click "Save" on any business to keep it here.' : 'Use "Get best price" in a category or on a business to get calls from businesses.'}
          </div>
        )}
        {list && list.length > 0 && (
          <div className="space-y-3">
            {tab === 'saved' ? list.map((l) => (
              <Link key={l.id} to={`/directory?listing=${l.id}`}
                className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-5 flex items-center gap-4 hover:border-brand-200">
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold text-navy-900">{l.name}</p>
                  <p className="text-sm text-slate-500">{[l.categoryName, l.mohalla].filter(Boolean).join(' • ')}</p>
                  <RatingBadge l={l} className="mt-1.5" />
                </div>
                <ChevronRight className="w-5 h-5 text-slate-300" />
              </Link>
            )) : list.map((e) => (
              <div key={e.id} className="bg-white rounded-2xl border border-slate-100 shadow-card-soft p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-extrabold text-navy-900">
                    {e.listingId ? <Link to={`/directory?listing=${e.listingId}`} className="hover:underline">{e.listingName}</Link> : e.categoryName}
                  </p>
                  <span className="text-xs text-slate-400 shrink-0">{timeAgo(e.createdAt)}</span>
                </div>
                <p className="text-sm text-slate-700 mt-1">{e.message}</p>
                <p className="text-xs text-slate-500 mt-2">Sent to {e.sentTo} business{e.sentTo === 1 ? '' : 'es'}{e.mohalla ? ` • ${e.mohalla}` : ''}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
