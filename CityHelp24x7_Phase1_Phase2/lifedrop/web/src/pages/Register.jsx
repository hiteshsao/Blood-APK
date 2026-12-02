import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Droplet, MapPin, AlertCircle, Navigation, BookOpen, Store, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility';
import { LAUNCH_AREA } from '../config/launchArea';

const PERKS = [
  { icon: BookOpen, label: 'City directory' },
  { icon: Store, label: 'List your business' },
  { icon: Droplet, label: 'Blood help' },
];

/**
 * One free account for everything (city directory, your business listing, blood help).
 * Becoming a blood donor is optional: blood group, age and location are asked only when the switch is on.
 */
export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { toast } = useToast();

  const [isDonor, setIsDonor] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    bloodGroup: 'A+',
    age: '',
    gender: 'MALE',
    latitude: LAUNCH_AREA.lat,
    longitude: LAUNCH_AREA.lng,
  });
  const [locationSet, setLocationSet] = useState(false);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState(null);

  const set = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        set('latitude', parseFloat(pos.coords.latitude.toFixed(4)));
        set('longitude', parseFloat(pos.coords.longitude.toFixed(4)));
        setLocationSet(true);
        toast.success('Location added. Patients near you can now find you.');
      },
      () => {
        setLocating(false);
        toast.warning('Could not get your location. We will use Raigarh city centre for now.');
      },
      { timeout: 10000 }
    );
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = 'Full name is required';
    if (!formData.email.trim()) errors.email = 'Email address is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errors.email = 'Please enter a valid email address';
    if (!formData.password) errors.password = 'Password is required';
    else if (formData.password.length < 8) errors.password = 'Password must be at least 8 characters long';
    if (!formData.phone.trim()) errors.phone = 'Mobile number is required';
    else if (!/^\d{10}$/.test(formData.phone.trim())) errors.phone = 'Enter a valid 10-digit mobile number';
    if (isDonor) {
      const age = parseInt(formData.age, 10);
      if (isNaN(age) || age < 18 || age > 65) errors.age = 'Blood donors must be 18 to 65 years old';
      if (!formData.bloodGroup) errors.bloodGroup = 'Blood group is required for donors';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError(null);
    if (!validateForm()) {
      toast.error('Please fix the highlighted fields.');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        phone: formData.phone.trim(),
        city: LAUNCH_AREA.city,
        latitude: formData.latitude,
        longitude: formData.longitude,
        donor: isDonor,
        ...(isDonor
          ? { bloodGroup: formData.bloodGroup, age: parseInt(formData.age, 10), gender: formData.gender }
          : {}),
      };
      const data = await register(payload);
      if (data?.verificationRequired) {
        // Email code first; the site opens after the code is verified
        toast.success(`Code sent to ${data.email}`);
        navigate('/verify-email', { state: { email: data.email, next: isDonor ? '/donor/dashboard' : '/' } });
        return;
      }
      toast.success(`Welcome to MyCityZone, ${formData.name.trim().split(' ')[0]}!`);
      navigate(isDonor ? '/donor/dashboard' : '/', { replace: true });
    } catch (err) {
      const data = err.response?.data;
      if (!err.response) {
        setGeneralError('Server is waking up or unreachable. Please try again in a minute.');
      } else if (data?.data && typeof data.data === 'object') {
        setFieldErrors(data.data);
        setGeneralError(data.message || 'Please fix the highlighted fields.');
      } else {
        setGeneralError(data?.message || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const input = (err) =>
    `w-full bg-slate-50 border rounded-xl px-4 py-3 text-sm font-semibold text-navy-900 focus:outline-none focus:ring-2 ${
      err ? 'border-red-400 focus:ring-red-400 bg-red-50/30' : 'border-slate-200 focus:ring-brand-500'
    }`;
  const label = 'block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5';
  const errText = (k) => (fieldErrors[k] ? <p className="text-xs text-red-600 font-bold mt-1">{fieldErrors[k]}</p> : null);

  return (
    <div className="py-12 bg-[#FFF8F8] min-h-[calc(100vh-160px)] flex items-center justify-center">
      <div className="max-w-xl w-full mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#991B1B] to-[#C62828] flex items-center justify-center text-white mx-auto shadow-md mb-3">
            <UserPlus className="w-6 h-6" />
          </div>
          <h1 className="text-3xl font-extrabold text-navy-900 tracking-tight">Create your free account</h1>
          <p className="text-slate-600 text-sm mt-1">One account for everything in MyCityZone, Raigarh.</p>
          <div className="flex justify-center gap-2 mt-4 flex-wrap">
            {PERKS.map(({ icon: Icon, label: text }) => (
              <span key={text} className="inline-flex items-center gap-1.5 bg-white border border-brand-100 text-brand-800 text-xs font-bold px-3 py-1.5 rounded-full">
                <Icon className="w-3.5 h-3.5" /> {text}
              </span>
            ))}
          </div>
        </div>

        {generalError && (
          <div className="p-4 mb-6 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            <span>{generalError}</span>
          </div>
        )}

        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200">
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label className={label} htmlFor="reg-name">Full name *</label>
              <input id="reg-name" type="text" value={formData.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Ramesh Patel" className={input(fieldErrors.name)} />
              {errText('name')}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={label} htmlFor="reg-email">Email *</label>
                <input id="reg-email" type="email" value={formData.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" className={input(fieldErrors.email)} />
                {errText('email')}
              </div>
              <div>
                <label className={label} htmlFor="reg-phone">Mobile number *</label>
                <input id="reg-phone" type="tel" maxLength={10} value={formData.phone} onChange={(e) => set('phone', e.target.value.replace(/\D/g, ''))} placeholder="10-digit mobile" className={input(fieldErrors.phone)} />
                {errText('phone')}
              </div>
            </div>

            <div>
              <label className={label} htmlFor="reg-password">Password (min 8 characters) *</label>
              <input id="reg-password" type="password" value={formData.password} onChange={(e) => set('password', e.target.value)} placeholder="Choose a password" className={input(fieldErrors.password)} />
              {errText('password')}
            </div>

            <div className="flex items-center gap-2 text-sm text-slate-600 bg-slate-50 rounded-xl px-4 py-3">
              <MapPin className="w-4 h-4 text-brand-700" />
              City: <span className="font-bold text-navy-900">{LAUNCH_AREA.label}</span>
            </div>

            {/* Optional: blood donor */}
            <div className={`rounded-2xl border-2 transition-colors ${isDonor ? 'border-red-300 bg-red-50/40' : 'border-slate-200'}`}>
              <label className="flex items-start gap-3 p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDonor}
                  onChange={(e) => { setIsDonor(e.target.checked); setFieldErrors({}); }}
                  className="mt-1 w-4 h-4 accent-red-700"
                />
                <span>
                  <span className="font-bold text-navy-900 flex items-center gap-1.5">
                    <Droplet className="w-4 h-4 text-red-600" /> I also want to be a blood donor
                  </span>
                  <span className="block text-xs text-slate-500 mt-0.5">
                    Optional. You can also turn this on later from your profile.
                  </span>
                </span>
              </label>

              {isDonor && (
                <div className="px-4 pb-4 space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className={label} htmlFor="reg-bg">Blood group *</label>
                      <select id="reg-bg" value={formData.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-3 text-sm font-black text-red-700 focus:outline-none focus:ring-2 focus:ring-brand-500">
                        {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                      {errText('bloodGroup')}
                    </div>
                    <div>
                      <label className={label} htmlFor="reg-age">Age *</label>
                      <input id="reg-age" type="number" min={18} max={65} value={formData.age} onChange={(e) => set('age', e.target.value)} placeholder="18-65" className={input(fieldErrors.age)} />
                      {errText('age')}
                    </div>
                    <div>
                      <label className={label} htmlFor="reg-gender">Gender</label>
                      <select id="reg-gender" value={formData.gender} onChange={(e) => set('gender', e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-3 text-sm font-semibold text-navy-900 focus:outline-none focus:ring-2 focus:ring-brand-500">
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    disabled={locating}
                    className="w-full bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 px-3 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <Navigation className={`w-4 h-4 text-red-600 ${locating ? 'animate-spin' : ''}`} />
                    {locating ? 'Locating...' : locationSet ? 'Location added ✓' : 'Add my location (helps nearby patients find you)'}
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-700 hover:bg-brand-800 text-white font-extrabold py-4 px-6 rounded-2xl shadow-md transition-all disabled:opacity-50 text-base"
            >
              {loading ? 'Creating your account...' : 'Create account'}
            </button>

            <p className="text-center text-xs text-slate-500">
              Already have an account?{' '}
              <Link to="/login" className="text-brand-700 font-bold hover:underline">Sign in</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
