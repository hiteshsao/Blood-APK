import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, KeyRound, Lock, ArrowLeft, AlertCircle } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { homePathFor } from '../utils/userRoles';

const input =
  'w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pl-10 text-sm font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-brand-500';

/** Two steps: email -> 6-digit code + new password. Logs the user in when done. */
export default function ForgotPassword() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const message = (err, fallback) =>
    !err?.response ? 'Server is waking up or unreachable. Please try again in a minute.' : err.response.data?.message || fallback;

  const sendCode = async (e) => {
    e?.preventDefault();
    setError('');
    if (!email.trim()) return setError('Enter your registered email.');
    setBusy(true);
    try {
      await axiosInstance.post('/api/auth/password/forgot', { email: email.trim() });
      toast.success('If this email is registered, a 6-digit code has been sent.');
      setStep(2);
    } catch (err) {
      setError(message(err, 'Could not send the code.'));
    } finally {
      setBusy(false);
    }
  };

  const reset = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp)) return setError('The code has 6 digits.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const res = await axiosInstance.post('/api/auth/password/reset', {
        email: email.trim(),
        otp,
        newPassword: password,
      });
      const data = res.data?.data;
      await login(data.token, data.user);
      toast.success('Password changed. Welcome back!');
      navigate(homePathFor(data.user), { replace: true });
    } catch (err) {
      setError(err?.response?.status === 401 ? 'Wrong or expired code. Request a new one.' : message(err, 'Could not reset password.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#FFF8F8] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-card-soft border border-slate-100 p-8 animate-fade-up">
        <Link to="/login" className="inline-flex items-center gap-1 text-sm font-bold text-slate-500 hover:text-brand-700">
          <ArrowLeft className="w-4 h-4" /> Back to sign in
        </Link>
        <span className="mt-5 w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center">
          <KeyRound className="w-6 h-6" />
        </span>
        <h1 className="text-2xl font-extrabold text-navy-900 mt-3">Forgot password</h1>
        <p className="text-sm text-slate-500 mt-1">
          {step === 1 ? 'We will email you a 6-digit code.' : `Enter the code sent to ${email} and choose a new password.`}
        </p>

        {error && (
          <div className="mt-4 flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm font-semibold rounded-xl p-3">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> {error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={sendCode} className="mt-6 space-y-4">
            <div className="relative">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={input} aria-label="Email" />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            </div>
            <button disabled={busy} className="w-full bg-brand-700 hover:bg-brand-800 text-white font-extrabold py-3.5 rounded-xl disabled:opacity-50">
              {busy ? 'Sending...' : 'Send code'}
            </button>
          </form>
        ) : (
          <form onSubmit={reset} className="mt-6 space-y-4">
            <div className="relative">
              <input inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="6-digit code" className={`${input} tracking-[0.4em]`} aria-label="Code" />
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            </div>
            <div className="relative">
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password (min 8)" className={input} aria-label="New password" />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            </div>
            <div className="relative">
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm new password" className={input} aria-label="Confirm password" />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            </div>
            <button disabled={busy} className="w-full bg-brand-700 hover:bg-brand-800 text-white font-extrabold py-3.5 rounded-xl disabled:opacity-50">
              {busy ? 'Saving...' : 'Reset password'}
            </button>
            <button type="button" onClick={sendCode} disabled={busy} className="w-full text-sm font-bold text-brand-700 hover:text-brand-800">
              Resend code
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
