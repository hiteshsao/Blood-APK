import React, { useState } from 'react';
import { Droplet } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility';
import { usePhotoGate } from './ProfilePhoto';

/**
 * Lets a signed-in user who is not a donor yet switch on their donor profile
 * (blood group, age, gender, platelets). Same API as the mobile DonorOnboardingScreen.
 */
export default function BecomeDonorCard({ profile, onDone, onError }) {
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [age, setAge] = useState(profile?.age ? String(profile.age) : '');
  const [gender, setGender] = useState(profile?.gender || 'MALE');
  const [platelets, setPlatelets] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const photoGate = usePhotoGate();

  async function submit(e) {
    e.preventDefault();
    const n = parseInt(age, 10);
    if (!n || n < 18 || n > 65) {
      setError('Donors must be between 18 and 65 years old.');
      return;
    }
    setError('');
    if (!(await photoGate.ask('Add your photo before becoming a donor. Patients trust a real face.'))) return;
    setSaving(true);
    try {
      await axiosInstance.put('/api/users/donor-profile', {
        bloodGroup,
        age: n,
        gender,
        available: true,
        canDonatePlatelets: platelets,
      });
      onDone?.();
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not turn on donor profile. Try again.';
      setError(msg);
      onError?.(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-red-200 space-y-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
          <Droplet className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-lg font-bold text-navy-900">Become a blood donor</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Nearby patients who need your blood group can send you an alert. Your phone number stays private until you accept.
          </p>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Your blood group *</label>
        <div className="grid grid-cols-4 gap-2">
          {BLOOD_GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={bloodGroup === g}
              onClick={() => setBloodGroup(g)}
              className={`py-3 rounded-xl font-black text-sm border transition-colors ${
                bloodGroup === g
                  ? 'bg-[#DC2626] text-white border-[#DC2626]'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="donor-age" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Age *</label>
          <input
            id="donor-age"
            type="number"
            inputMode="numeric"
            min={18}
            max={65}
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="18 - 65"
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold"
          />
        </div>
        <div>
          <label htmlFor="donor-gender" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Gender</label>
          <select
            id="donor-gender"
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
      </div>

      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input type="checkbox" checked={platelets} onChange={(e) => setPlatelets(e.target.checked)} className="mt-1 h-4 w-4 accent-red-600" />
        <span>I can also give platelets (dengue, cancer care, surgery)</span>
      </label>

      {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
      {photoGate.sheet}

      <button
        type="submit"
        disabled={saving}
        className="w-full bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white font-bold py-3 rounded-xl transition-colors"
      >
        {saving ? 'Saving...' : 'Turn on donor profile'}
      </button>
    </form>
  );
}
