import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { homePathFor } from '../utils/userRoles';

/** After sign-up (or login with an unconfirmed email): enter the emailed code, then the site opens. */
export default function VerifyEmail() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { verifyOtp, sendOtp } = useAuth();
  const { toast } = useToast();
  const email = state?.email || '';
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(60);
  const refs = useRef([]);

  useEffect(() => {
    window.scrollTo(0, 0);
    refs.current[0]?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (!email) return <Navigate to="/login" replace />;

  const setDigit = (i, v) => {
    const clean = v.replace(/\D/g, '');
    setError('');
    if (clean.length > 1) {
      // pasted the whole code
      const next = clean.slice(0, 6).split('');
      setDigits([...next, ...Array(6 - next.length).fill('')]);
      refs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    const next = [...digits];
    next[i] = clean;
    setDigits(next);
    if (clean && i < 5) refs.current[i + 1]?.focus();
  };

  const onKey = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };

  const verify = async (e) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length !== 6) {
      setError('Enter the 6-digit code from the email.');
      return;
    }
    setBusy(true);
    try {
      const data = await verifyOtp(email, code);
      toast.success(`Email verified. Welcome, ${data?.user?.name?.split(' ')[0] || 'friend'}!`);
      navigate(state?.next || homePathFor(data?.user), { replace: true });
    } catch (err) {
      if (!err.response) setError('Server is waking up or unreachable. Try again in a minute.');
      else if (err.response.status === 401) setError('Wrong or expired code. Check it or send a new one.');
      else setError(err.response.data?.message || 'Could not verify the code.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError('');
    try {
      await sendOtp(email);
      toast.success(`New code sent to ${email}`);
      setDigits(['', '', '', '', '', '']);
      setWait(60);
      refs.current[0]?.focus();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send a new code.');
    }
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <Link to="/login" className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-700">
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
          <MailCheck className="h-8 w-8 text-red-700" />
        </div>
        <h1 className="text-center text-2xl font-extrabold text-slate-900">Verify your email</h1>
        <p className="mt-2 text-center text-sm text-slate-500">
          We sent a 6-digit code to <span className="font-bold text-slate-700">{email}</span>. Check inbox and spam.
        </p>

        <form onSubmit={verify} className="mt-6">
          {error && (
            <p className="mb-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          )}
          <div className="flex justify-center gap-2" aria-label="6-digit code">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => (refs.current[i] = el)}
                value={d}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => onKey(i, e)}
                inputMode="numeric"
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                aria-label={`Digit ${i + 1}`}
                className="h-14 w-12 rounded-xl border border-slate-200 text-center text-2xl font-bold text-slate-900 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
              />
            ))}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Verify and continue
          </button>
        </form>
        <button
          type="button"
          onClick={resend}
          disabled={wait > 0}
          className="mt-3 w-full py-2 text-sm font-bold text-red-700 disabled:text-slate-400"
        >
          {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
        </button>
      </div>
    </div>
  );
}
