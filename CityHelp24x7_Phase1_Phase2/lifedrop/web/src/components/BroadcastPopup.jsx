import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Megaphone, Siren, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import axiosInstance from '../api/axiosInstance';
import useLiveRefresh from '../utils/useLiveRefresh';

const MAX_AGE_SECONDS = 6 * 60 * 60; // older broadcasts stay in the bell only

/**
 * Shows unread admin broadcasts (an admin SOS sent to everyone, or an announcement)
 * as a popup for every signed-in user, once each. Closing it marks it read.
 */
export default function BroadcastPopup() {
  const { isAuthenticated } = useAuth();
  const [current, setCurrent] = useState(null);
  const shown = useRef(new Set());
  const open = useRef(false); // a popup is on screen: wait, so the next one is not skipped

  const check = useCallback(async () => {
    if (!isAuthenticated || open.current) return;
    try {
      const res = await axiosInstance.get('/api/notifications', { params: { page: 0, size: 10 } });
      // The server closes broadcasts of an SOS that is over (marked read), and measures the age itself
      const next = (res.data?.data?.content || []).find(
        (n) =>
          n.type === 'BROADCAST' &&
          !n.read &&
          !shown.current.has(n.id) &&
          (n.ageSeconds == null || n.ageSeconds < MAX_AGE_SECONDS)
      );
      if (next && !open.current) {
        open.current = true;
        shown.current.add(next.id);
        setCurrent(next);
      }
    } catch {
      // offline: try again next time
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) check();
    else {
      setCurrent(null);
      open.current = false;
    }
  }, [isAuthenticated, check]);
  useLiveRefresh(check, { enabled: isAuthenticated });

  const close = async () => {
    const n = current;
    setCurrent(null);
    open.current = false;
    try {
      await axiosInstance.put(`/api/notifications/${n.id}/read`);
    } catch {
      // ignore
    }
    check();
  };

  if (!current) return null;
  const isSos = Boolean(current.relatedRequestId);
  const Icon = isSos ? Siren : Megaphone;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className={`flex items-start gap-3 p-5 text-white ${isSos ? 'bg-red-700' : 'bg-navy-900'}`}>
          <Icon className="mt-0.5 h-6 w-6 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black uppercase tracking-wider opacity-80">{isSos ? 'Emergency SOS' : 'Announcement'}</p>
            <h2 className="text-lg font-extrabold break-words">{current.title}</h2>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="rounded-lg p-1 hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">
          <p className="whitespace-pre-line text-sm text-slate-700 break-words">{current.body}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {isSos && (
              <a href="tel:108" className="rounded-xl border border-red-200 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50">
                Call 108
              </a>
            )}
            <button type="button" onClick={close} className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800">
              OK, seen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
