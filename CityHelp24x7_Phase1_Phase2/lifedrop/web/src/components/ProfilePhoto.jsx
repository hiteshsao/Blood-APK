import { useCallback, useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2 } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { mediaUrl, uploadPhoto } from '../utils/media';

export const isPhotoRequired = (err) => err?.response?.data?.data?.code === 'PHOTO_REQUIRED';

/** Uploads a file and saves it as the profile photo; returns the refreshed user. */
export async function saveProfilePhoto(file, refreshUser) {
  const up = await uploadPhoto(file);
  await axiosInstance.put('/api/users/me', { photoUrl: up.url });
  return (refreshUser && (await refreshUser())) || { photoUrl: up.url };
}

export function Avatar({ src, name, size = 48, className = '' }) {
  const initials = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  const style = { width: size, height: size };
  return src ? (
    <img src={mediaUrl(src)} alt={name ? `${name}'s photo` : 'Profile photo'} style={style} className={`rounded-full object-cover bg-brand-50 ${className}`} />
  ) : (
    <span style={{ ...style, fontSize: size * 0.38 }} className={`inline-flex items-center justify-center rounded-full bg-brand-50 font-extrabold text-brand-600 ${className}`}>
      {initials}
    </span>
  );
}

/** Hidden file input + button that changes the profile photo. */
export function ChangePhotoButton({ children, className = '', onError, onDone, label = 'Change profile photo' }) {
  const { refreshUser } = useAuth();
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      await saveProfilePhoto(file, refreshUser);
      onDone?.();
    } catch (err) {
      onError?.(err?.response?.data?.message || err?.message || 'Could not upload the photo.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={pick} />
      <button type="button" aria-label={label} disabled={busy} onClick={() => ref.current?.click()} className={className}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : children}
      </button>
    </>
  );
}

/**
 * usePhotoGate(): ask() always resolves true (profile photo is optional).
 * Render {sheet} once. force(reason) always opens it.
 */
export function usePhotoGate() {
  const { user, refreshUser } = useAuth();
  const [pending, setPending] = useState(null);
  const open = useCallback((reason) => new Promise((resolve) => setPending({ reason, resolve })), []);
  // Photo is optional: never block the user up front. The sheet only opens via force() when the
  // server answers PHOTO_REQUIRED (i.e. BLOOD_REQUIRE_PHOTO=true was turned on).
  const ask = useCallback(() => Promise.resolve(true), []);
  const close = (ok) => {
    pending?.resolve(ok);
    setPending(null);
  };
  const sheet = pending ? <PhotoPrompt reason={pending.reason} name={user?.name} refreshUser={refreshUser} onClose={close} /> : null;
  return { ask, force: open, sheet };
}

function PhotoPrompt({ reason, name, refreshUser, onClose }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      await saveProfilePhoto(file, refreshUser);
      onClose(true);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not upload the photo. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/55 p-4" role="dialog" aria-modal="true" aria-labelledby="photo-title">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
        <div className="relative mx-auto mb-3 w-fit">
          <Avatar name={name} size={72} />
          <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-brand-600 text-white">
            <Camera className="h-3.5 w-3.5" />
          </span>
        </div>
        <h2 id="photo-title" className="text-lg font-extrabold text-slate-900">Add your profile photo</h2>
        <p className="mt-2 text-sm text-slate-500">
          {reason || 'Blood requesters and donors need a clear face photo, so both sides know who they are meeting.'}
        </p>
        {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
        <input ref={ref} type="file" accept="image/*" className="hidden" onChange={pick} />
        <button
          type="button"
          disabled={busy}
          onClick={() => ref.current?.click()}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 font-bold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {busy ? 'Uploading...' : 'Choose photo'}
        </button>
        <button type="button" disabled={busy} onClick={() => onClose(false)} className="mt-2 w-full py-2 text-sm font-semibold text-slate-500 hover:text-slate-700">
          Not now
        </button>
      </div>
    </div>
  );
}
