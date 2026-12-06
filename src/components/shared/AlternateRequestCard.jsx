import React, { useState } from 'react';
import { MapPin, Users } from 'lucide-react';
import { motion } from 'motion/react';
import {
  NotificationCardHeader,
  notificationAcceptClass,
  notificationCardClass,
  notificationDeclineClass,
} from '@/components/shared/NotificationLayout';

export function AlternateRequestCard({ request, time, onAccept, onReject, label = 'Alternate', ...motionProps }) {
  const [busy, setBusy] = useState(false);

  const respond = async (action) => {
    setBusy(true);
    try {
      await action(request.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.article {...motionProps} className={`${notificationCardClass} border-l-blue-600`}>
      <NotificationCardHeader icon={Users} label={`${label} Request`} time={time} />
      <h2 className="text-lg leading-snug font-bold break-words text-slate-900">{request.name}</h2>
      <p className="mt-1.5 text-sm text-slate-600">{request.name} wants you to be their {label.toLowerCase()}.</p>
      {request.address && (
        <p className="mt-3 flex items-start gap-2 text-sm text-slate-600">
          <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
          <span className="min-w-0 break-words">{request.address}</span>
        </p>
      )}
      <p className="mt-3 text-sm text-slate-600">Accepting adds you both to each other&apos;s {label}s lists.</p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <button type="button" disabled={busy} onClick={() => respond(onReject)} className={notificationDeclineClass}>
          Reject
        </button>
        <button type="button" disabled={busy} onClick={() => respond(onAccept)} className={notificationAcceptClass}>
          Accept
        </button>
      </div>
    </motion.article>
  );
}
