import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Heart, MapPin } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { isDonorUser } from '../utils/userRoles';
import { typeLabel } from './BloodRequestFields';

/**
 * Blood request popup for signed-in donors on the website.
 * Checks the donor feed every 30 s (and when the tab is shown again) for new
 * requests still waiting for this donor, and shows each one once.
 * It also tells the server where the donor is: the server only sends requests
 * to donors it can place near the patient.
 */

const SEEN_KEY = 'mcz_sos_seen';
const PLACE_SYNC_KEY = 'mcz_donor_place_sync';
const POLL_MS = 10000;
const PLACE_SYNC_MS = 30 * 60 * 1000;
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

/**
 * Share the donor's location with the server (at most every 30 minutes).
 * If the browser gives no location and the donor has no city yet, use the only
 * city the service runs in, so the donor still gets requests from that city.
 */
const syncDonorPlace = async (user) => {
  const last = Number(localStorage.getItem(PLACE_SYNC_KEY) || 0);
  if (Date.now() - last < PLACE_SYNC_MS) return;
  localStorage.setItem(PLACE_SYNC_KEY, String(Date.now()));

  const coords = await new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 }
    );
  });
  try {
    if (coords) {
      await axiosInstance.put('/api/users/location', { latitude: coords.latitude, longitude: coords.longitude });
      return;
    }
    if (!user?.cityId) {
      const res = await axiosInstance.get('/api/cities');
      const cities = res.data?.data || [];
      if (cities.length === 1) await axiosInstance.put('/api/users/city', { cityId: cities[0].id });
    }
  } catch {
    localStorage.removeItem(PLACE_SYNC_KEY); // try again next visit
  }
};

const groupLabel = (g) => (g ? String(g).replace('_POSITIVE', '+').replace('_NEGATIVE', '-') : '?');

const readSeen = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'));
  } catch {
    return new Set();
  }
};

export default function DonorSosPopup() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const donor = isDonorUser(user);
  const [queue, setQueue] = useState([]);
  const seen = useRef(readSeen());

  const check = useCallback(async () => {
    try {
      const res = await axiosInstance.get('/api/donor/requests');
      const now = Date.now();
      const fresh = (res.data?.data || []).filter(
        (r) =>
          r.myResponseStatus === 'PENDING' &&
          !seen.current.has(r.requestId) &&
          (!r.createdAt || now - new Date(r.createdAt).getTime() < MAX_AGE_MS)
      );
      if (fresh.length) {
        setQueue((q) => [...q, ...fresh.filter((r) => !q.some((x) => x.requestId === r.requestId))]);
      }
    } catch {
      // offline or server waking up: try next time
    }
  }, []);

  useEffect(() => {
    if (!donor) return undefined;
    syncDonorPlace(user).finally(check);
    const timer = setInterval(() => document.visibilityState === 'visible' && check(), POLL_MS);
    const onShow = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onShow);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donor, check]);

  const current = queue[0];

  useEffect(() => {
    if (current && navigator.vibrate) navigator.vibrate([400, 200, 400]);
  }, [current]);

  if (!donor || !current) return null;

  const close = (help) => {
    seen.current.add(current.requestId);
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen.current].slice(-100)));
    setQueue((q) => q.slice(1));
    if (help) navigate(`/donor/dashboard#req-${current.requestId}`);
  };

  const what = typeLabel(current.requestType).toLowerCase();
  const place = [current.hospital, current.mohalla || current.city].filter(Boolean).join(', ');

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-red-950/80 p-4" role="alertdialog" aria-modal="true" aria-labelledby="sos-title">
      <div className="w-full max-w-sm rounded-[28px] bg-white p-6 text-center shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1.5 text-xs font-black tracking-wider text-white">
            <AlertCircle className="h-4 w-4" /> {current.urgency === 'URGENT' ? 'SOS ALERT' : 'BLOOD REQUEST'}
          </span>
          {queue.length > 1 && <span className="text-xs font-bold text-slate-500">+{queue.length - 1} more</span>}
        </div>

        <div className="mx-auto mt-5 flex h-24 w-24 items-center justify-center rounded-full border-4 border-red-200 bg-red-100 text-4xl font-black text-red-700">
          {groupLabel(current.bloodGroup)}
        </div>

        <h2 id="sos-title" className="mt-4 text-2xl font-black text-slate-900">
          {groupLabel(current.bloodGroup)} {what} needed{current.urgency === 'URGENT' ? ' now' : ''}
        </h2>
        <p className="mt-1 text-sm font-bold text-slate-600">
          {current.unitsNeeded ? `${current.unitsNeeded} unit(s)` : current.urgency === 'URGENT' ? 'Urgent' : ''}
          {current.distanceKm != null && ` · ${Number(current.distanceKm).toFixed(1)} km away`}
        </p>

        {place && (
          <p className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-slate-800">
            <MapPin className="h-4 w-4 text-red-700" /> {place}
          </p>
        )}

        <p className="mt-3 text-sm text-slate-500">A patient near you needs help. If you can donate, open the request to accept it.</p>

        <button
          type="button"
          onClick={() => close(true)}
          autoFocus
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 py-3.5 text-lg font-black text-white hover:bg-red-700"
        >
          <Heart className="h-5 w-5" /> I can help
        </button>
        <button type="button" onClick={() => close(false)} className="mt-1 w-full py-2.5 text-sm font-bold text-slate-500 hover:text-slate-700">
          Not now
        </button>
      </div>
    </div>
  );
}
