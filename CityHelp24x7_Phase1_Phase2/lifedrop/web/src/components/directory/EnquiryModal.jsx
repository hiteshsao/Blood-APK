import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, MessagesSquare, X } from 'lucide-react';
import { directoryApi, errorText } from '../../api/directoryApi';
import { useAuth } from '../../context/AuthContext';

/**
 * "Get best price": with listingId it goes to that one business; with categoryId to the businesses of that
 * category that manage their listing in the app. The user's name and phone are shared so they can call back.
 */
export default function EnquiryModal({ listingId, categoryId, title, areas = [], startArea = '', onClose }) {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [mohalla, setMohalla] = useState(startArea);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const send = async (e) => {
    e.preventDefault();
    if (message.trim().length < 5) return setErr('Write a little more about what you need.');
    setBusy(true);
    setErr('');
    try {
      const r = await directoryApi.enquire({ listingId, categoryId: listingId ? undefined : categoryId, message: message.trim(), mohalla: mohalla || undefined });
      setDone(r.message || 'Sent. Businesses will call you back.');
    } catch (ex) {
      setErr(errorText(ex, 'Could not send'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-6" onClick={onClose} role="presentation">
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Get best price">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-navy-900 text-white flex items-center justify-center"><MessagesSquare className="w-5 h-5" /></span>
            <div>
              <h2 className="text-xl font-extrabold text-navy-900">Get best price</h2>
              {title && <p className="text-sm text-slate-500">{title}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

        {done ? (
          <div className="text-center py-6">
            <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
            <p className="text-xl font-extrabold text-navy-900 mt-3">Enquiry sent</p>
            <p className="text-slate-700 mt-1">{done}</p>
            <p className="text-xs text-slate-500 mt-2">Keep your phone nearby. You can see your enquiries under Saved → My enquiries.</p>
            <button type="button" onClick={onClose} className="mt-5 bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl px-6 py-2.5">Done</button>
          </div>
        ) : (
          <form onSubmit={send} className="mt-5 space-y-4">
            <div>
              <label htmlFor="enq-msg" className="font-bold text-sm text-navy-900">What do you need?</label>
              <textarea id="enq-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} rows={4}
                placeholder={listingId ? 'e.g. Price for full house painting, 2BHK' : `e.g. Need a ${title || 'service'} tomorrow morning`}
                className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-brand-400" />
              <p className="text-right text-[11px] text-slate-400">{message.length}/500</p>
            </div>
            {areas.length > 0 && (
              <div>
                <label htmlFor="enq-area" className="font-bold text-sm text-navy-900">Your area (optional)</label>
                <select id="enq-area" value={mohalla} onChange={(e) => setMohalla(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none">
                  <option value="">Not now</option>
                  {areas.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
                </select>
              </div>
            )}
            <p className="text-xs text-slate-500">
              {listingId ? 'This business' : `Businesses in ${title || 'this category'}`} will see your name{user?.name ? ` (${user.name})` : ''} and
              phone{user?.phone ? ` (${user.phone})` : ''} to call you back.
            </p>
            {err && <p className="text-sm text-red-600 font-semibold">{err}</p>}
            <button type="submit" disabled={busy}
              className="w-full bg-brand-700 hover:bg-brand-800 text-white font-extrabold rounded-xl py-3 inline-flex items-center justify-center gap-2 disabled:opacity-60">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Send enquiry
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
