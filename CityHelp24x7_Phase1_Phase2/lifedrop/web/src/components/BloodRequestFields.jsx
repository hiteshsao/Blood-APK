import { useEffect, useState } from 'react';
import { Droplets, FlaskConical, Lock } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';

const OTHER = '__other__';
const label = 'block text-sm font-bold text-slate-700 mb-1.5';
const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-slate-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100';

export const EMPTY_ADDRESS = { mohalla: '', hospital: '', addressLine: '', landmark: '' };

export const typeLabel = (t) => (t === 'PLATELETS' ? 'Platelets' : 'Blood');

/** Error text, or null when the address is good enough. */
export const addressError = (a) => {
  if (!a?.mohalla?.trim()) return "Choose the patient's mohalla / area.";
  if (!a?.hospital?.trim() && !a?.addressLine?.trim()) return 'Add the hospital name or the house / street.';
  return null;
};

export const addressPayload = (a) => ({
  mohalla: a.mohalla.trim(),
  hospital: a.hospital.trim() || undefined,
  addressLine: a.addressLine.trim() || undefined,
  landmark: a.landmark.trim() || undefined,
});

/** Blood / Platelets switch. */
export function RequestTypeToggle({ value, onChange }) {
  const opts = [
    { key: 'BLOOD', label: 'Blood', Icon: Droplets, hint: 'Whole blood. Donors can give every 90 days.' },
    { key: 'PLATELETS', label: 'Platelets', Icon: FlaskConical, hint: 'For dengue, cancer care, surgery. Goes only to platelet donors.' },
  ];
  const cur = opts.find((o) => o.key === value) || opts[0];
  return (
    <div>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Patient needs">
        {opts.map(({ key, label: l, Icon }) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={cur.key === key}
            onClick={() => onChange(key)}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold transition ${
              cur.key === key ? 'bg-white text-brand-600 shadow-sm ring-1 ring-brand-100' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Icon className="h-4 w-4" /> {l}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs font-medium text-slate-500">{cur.hint}</p>
    </div>
  );
}

export function RequestTypeBadge({ type }) {
  if (type !== 'PLATELETS') return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-violet-100 px-1.5 py-0.5 text-[11px] font-bold text-violet-700">
      <FlaskConical className="h-3 w-3" /> Platelets
    </span>
  );
}

/**
 * Patient address, Raigarh style. Donors see mohalla + hospital; house and landmark
 * only after they accept.
 */
export function PatientAddressFields({ value, onChange, idPrefix = 'pa' }) {
  const [areas, setAreas] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [otherArea, setOtherArea] = useState(false);
  const [otherHospital, setOtherHospital] = useState(false);

  useEffect(() => {
    axiosInstance.get('/api/directory/localities').then((r) => setAreas(r.data?.data || [])).catch(() => {});
    axiosInstance
      .get('/api/facilities', { params: { type: 'HOSPITAL', size: 100 } })
      .then((r) => setHospitals(r.data?.data?.content || []))
      .catch(() => {});
  }, []);

  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className={label} htmlFor={`${idPrefix}-mohalla`}>Mohalla / ward *</label>
        <select
          id={`${idPrefix}-mohalla`}
          className={input}
          value={otherArea ? OTHER : value.mohalla}
          onChange={(e) => {
            if (e.target.value === OTHER) { setOtherArea(true); onChange({ ...value, mohalla: '' }); }
            else { setOtherArea(false); onChange({ ...value, mohalla: e.target.value }); }
          }}
        >
          <option value="">Choose the area</option>
          {areas.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
          <option value={OTHER}>Other (type below)</option>
        </select>
        {otherArea && (
          <input className={`${input} mt-2`} value={value.mohalla} onChange={set('mohalla')} maxLength={120} placeholder="Type the mohalla / ward" />
        )}
      </div>
      <div>
        <label className={label} htmlFor={`${idPrefix}-hospital`}>Hospital</label>
        <select
          id={`${idPrefix}-hospital`}
          className={input}
          value={otherHospital ? OTHER : value.hospital}
          onChange={(e) => {
            if (e.target.value === OTHER) { setOtherHospital(true); onChange({ ...value, hospital: '' }); }
            else { setOtherHospital(false); onChange({ ...value, hospital: e.target.value }); }
          }}
        >
          <option value="">Not in hospital (at home)</option>
          {hospitals.map((h) => <option key={h.id} value={h.name}>{h.name}</option>)}
          <option value={OTHER}>Other (type below)</option>
        </select>
        {otherHospital && (
          <input className={`${input} mt-2`} value={value.hospital} onChange={set('hospital')} maxLength={160} placeholder="Type the hospital name" />
        )}
      </div>
      <div>
        <label className={label} htmlFor={`${idPrefix}-house`}>House / street</label>
        <input id={`${idPrefix}-house`} className={input} value={value.addressLine} onChange={set('addressLine')} maxLength={300} placeholder="e.g. Ward 12, House 45, Gali no. 3" />
      </div>
      <div>
        <label className={label} htmlFor={`${idPrefix}-landmark`}>Landmark</label>
        <input id={`${idPrefix}-landmark`} className={input} value={value.landmark} onChange={set('landmark')} maxLength={160} placeholder="e.g. Near Hanuman Mandir" />
      </div>
      <p className="sm:col-span-2 flex items-start gap-1.5 text-xs font-medium text-slate-500">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Donors see the mohalla and hospital. House and landmark are shared only with the donor who accepts.
      </p>
    </div>
  );
}
