import React, { useState } from 'react';
import { ShieldCheck, LogOut } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const field =
  'w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-brand-500';

/** Change password (keeps this device signed in) and sign out of every device. */
export default function AccountSecurityCard() {
  const { login, logout, user } = useAuth();
  const { toast } = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const change = async (e) => {
    e.preventDefault();
    if (next.length < 8) return toast.error('New password must be at least 8 characters.');
    if (next !== confirm) return toast.error('New passwords do not match.');
    setBusy(true);
    try {
      const res = await axiosInstance.put('/api/users/me/password', { currentPassword: current, newPassword: next });
      const data = res.data?.data;
      await login(data.token, data.user || user);
      setCurrent('');
      setNext('');
      setConfirm('');
      toast.success('Password changed. Other devices were signed out.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not change password.');
    } finally {
      setBusy(false);
    }
  };

  const logoutAll = async () => {
    if (!window.confirm('Sign out of MyCityZone on every phone and browser?')) return;
    try {
      await axiosInstance.post('/api/users/me/logout-all');
      toast.success('Signed out of all devices.');
      logout();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not sign out everywhere.');
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100">
      <h4 className="text-base font-bold text-navy-900 flex items-center gap-2">
        <ShieldCheck className="w-5 h-5 text-brand-600" /> Login & security
      </h4>
      <form onSubmit={change} className="grid sm:grid-cols-3 gap-3 mt-4">
        <input type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current password" className={field} aria-label="Current password" />
        <input type="password" required value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password (min 8)" className={field} aria-label="New password" />
        <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm new password" className={field} aria-label="Confirm new password" />
        <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3">
          <button disabled={busy} className="bg-brand-700 hover:bg-brand-800 text-white font-bold text-sm px-5 py-2.5 rounded-xl disabled:opacity-50">
            {busy ? 'Saving...' : 'Change password'}
          </button>
          <button type="button" onClick={logoutAll} className="flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-brand-700">
            <LogOut className="w-4 h-4" /> Sign out of all devices
          </button>
        </div>
      </form>
    </div>
  );
}
