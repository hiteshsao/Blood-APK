import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Pencil, Trash2 } from 'lucide-react';
import { directoryApi, errorText, timeAgo } from '../../api/directoryApi';
import { useToast } from '../../context/ToastContext';
import { Stars } from './Stars';

/** Ratings summary, the user's own review (add / edit / delete) and everyone's reviews. */
export default function ReviewsSection({ listingId, isOwner, onChanged }) {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [list, setList] = useState([]);
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await directoryApi.reviews(listingId, 0);
      setData(d);
      setList(d?.reviews?.content || []);
      setPage(0);
    } catch {
      setData({ average: null, count: 0, breakdown: {}, reviews: { content: [] } });
    }
  }, [listingId]);

  useEffect(() => { load(); }, [load]);

  const more = async () => {
    const d = await directoryApi.reviews(listingId, page + 1);
    setList((p) => [...p, ...(d?.reviews?.content || [])]);
    setPage(page + 1);
  };

  const startEdit = () => {
    setRating(data?.myReview?.rating || 0);
    setComment(data?.myReview?.comment || '');
    setErr('');
    setEditing(true);
  };

  const save = async () => {
    if (!rating) return setErr('Tap the stars to give a rating.');
    setBusy(true);
    setErr('');
    try {
      await directoryApi.saveReview(listingId, rating, comment.trim());
      toast.success('Thanks for your review');
      setEditing(false);
      await load();
      onChanged?.();
    } catch (e) {
      setErr(errorText(e, 'Could not save your review'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete your review?')) return;
    setBusy(true);
    try {
      await directoryApi.deleteReview(listingId);
      toast.success('Review deleted');
      setEditing(false);
      await load();
      onChanged?.();
    } catch (e) {
      toast.error(errorText(e, 'Could not delete the review'));
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <div className="h-32 rounded-2xl bg-slate-50 animate-pulse" />;
  const total = data.count || 0;
  const mine = data.myReview;

  return (
    <div className="border-t border-slate-100 pt-5">
      <h3 className="text-lg font-extrabold text-navy-900 mb-3">Ratings & reviews</h3>
      <div className="flex flex-col sm:flex-row gap-5 sm:items-center">
        <div className="text-center sm:w-32 shrink-0">
          <p className="text-4xl font-extrabold text-navy-900">{total ? Number(data.average).toFixed(1) : '–'}</p>
          <Stars value={data.average || 0} />
          <p className="text-xs text-slate-500 mt-1">{total} rating{total === 1 ? '' : 's'}</p>
        </div>
        <div className="flex-1 space-y-1">
          {[5, 4, 3, 2, 1].map((n) => {
            const c = data.breakdown?.[n] || 0;
            return (
              <div key={n} className="flex items-center gap-2 text-xs text-slate-500">
                <span className="w-3">{n}</span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <span className="block h-full bg-amber-400" style={{ width: `${total ? (c / total) * 100 : 0}%` }} />
                </div>
                <span className="w-5 text-right">{c}</span>
              </div>
            );
          })}
        </div>
      </div>

      {!isOwner && !editing && (
        <button type="button" onClick={startEdit}
          className="mt-4 inline-flex items-center gap-2 border-2 border-brand-700 text-brand-700 hover:bg-brand-50 font-bold rounded-xl px-4 py-2 text-sm">
          <Pencil className="w-4 h-4" /> {mine ? 'Edit your review' : 'Write a review'}
        </button>
      )}

      {editing && (
        <div className="mt-4 bg-slate-50 rounded-2xl p-4">
          <p className="font-bold text-navy-900 text-sm">Your rating</p>
          <Stars value={rating} size="w-7 h-7" onChange={setRating} />
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} rows={3}
            placeholder="Share your experience (optional)"
            className="mt-3 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-brand-400" />
          {err && <p className="text-sm text-red-600 font-semibold mt-1">{err}</p>}
          <div className="flex flex-wrap gap-2 mt-3">
            <button type="button" onClick={save} disabled={busy}
              className="bg-brand-700 hover:bg-brand-800 text-white font-bold rounded-xl px-4 py-2 text-sm inline-flex items-center gap-2 disabled:opacity-60">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Save review
            </button>
            <button type="button" onClick={() => setEditing(false)} className="border border-slate-200 bg-white font-bold rounded-xl px-4 py-2 text-sm text-slate-700">Cancel</button>
            {mine && (
              <button type="button" onClick={remove} disabled={busy} className="ml-auto text-red-600 font-bold text-sm inline-flex items-center gap-1">
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mt-5 space-y-4">
        {list.length === 0 ? (
          <p className="text-sm text-slate-500">No reviews yet. {isOwner ? '' : 'Be the first to review.'}</p>
        ) : list.map((r) => (
          <div key={r.id} className="flex gap-3">
            <span className="w-9 h-9 rounded-full bg-brand-50 text-brand-700 font-extrabold flex items-center justify-center shrink-0">{(r.userName || '?').charAt(0)}</span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy-900">{r.userName}{r.mine && <span className="ml-1 text-xs text-brand-700">(you)</span>}</p>
              <div className="flex items-center gap-2"><Stars value={r.rating} size="w-3.5 h-3.5" /><span className="text-xs text-slate-400">{timeAgo(r.updatedAt || r.createdAt)}</span></div>
              {r.comment && <p className="text-sm text-slate-700 mt-1 whitespace-pre-line">{r.comment}</p>}
            </div>
          </div>
        ))}
        {data.reviews && page + 1 < data.reviews.totalPages && (
          <button type="button" onClick={more} className="text-sm font-bold text-brand-700">Show more reviews</button>
        )}
      </div>
    </div>
  );
}
