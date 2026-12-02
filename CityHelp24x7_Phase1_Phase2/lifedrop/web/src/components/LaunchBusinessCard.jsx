import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Store, ArrowRight, Clock, BadgeCheck, XCircle } from 'lucide-react';
import axiosInstance from '../api/axiosInstance';

/** Profile card: "Launch your business", or the status of the user's business. */
export default function LaunchBusinessCard() {
  const [me, setMe] = useState(null);

  useEffect(() => {
    axiosInstance.get('/api/business/me').then((r) => setMe(r.data?.data)).catch(() => setMe(null));
  }, []);

  const sub = me?.latestSubmission;
  let title = 'Launch your business';
  let text = 'Add your shop or service to the Raigarh City Directory for free. Live after admin approval.';
  let Icon = Store;
  let cta = 'Launch your business';
  if (me?.dashboardOpen) {
    title = me.listing.name;
    text = 'Your business is live. See views, calls and WhatsApp taps in your Business Dashboard.';
    Icon = BadgeCheck;
    cta = 'Open Business Dashboard';
  } else if (sub?.status === 'PENDING') {
    title = 'Waiting for approval';
    text = `${sub.details?.name} was sent to the admin. Your dashboard opens after approval.`;
    Icon = Clock;
    cta = 'View details';
  } else if (sub?.status === 'REJECTED') {
    title = 'Business not approved';
    text = `Reason: ${sub.rejectReason}. Fix it and send again.`;
    Icon = XCircle;
    cta = 'Fix and send again';
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-100 shadow-card-soft p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
      <div className="flex items-start gap-4">
        <span className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"><Icon className="w-6 h-6" /></span>
        <div>
          <h3 className="text-lg font-extrabold text-navy-900">{title}</h3>
          <p className="text-sm text-slate-500 mt-0.5">{text}</p>
        </div>
      </div>
      <Link to="/business" className="bg-brand-700 hover:bg-brand-800 text-white font-bold px-5 py-2.5 rounded-xl inline-flex items-center gap-2 shrink-0">
        {cta} <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
