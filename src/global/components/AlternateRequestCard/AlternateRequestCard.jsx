import { useState } from 'react';
import { MapPin, Users } from 'lucide-react';
import { motion } from 'motion/react';
import {
  NotificationCardHeader,
  notificationAcceptClass,
  notificationCardClass,
  notificationDeclineClass,
} from '../NotificationLayout/NotificationLayout';
import './AlternateRequestCard.css';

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
    <motion.article {...motionProps} className={`${notificationCardClass} alternate-request-card-card`}>
      <NotificationCardHeader icon={Users} label={`${label} Request`} time={time} />
      <h2 className="alternate-request-card-heading">{request.name}</h2>
      <p className="alternate-request-card-wants-you-to-be-their-text">{request.name} wants you to be their {label.toLowerCase()}.</p>
      {request.address && (
        <p className="alternate-request-card-text">
          <MapPin aria-hidden="true" className="alternate-request-card-size-mappin" />
          <span className="alternate-request-card-label">{request.address}</span>
        </p>
      )}
      <p className="alternate-request-card-text-2">Accepting adds you both to each other&apos;s {label}s lists.</p>
      <div className="alternate-request-card-grid">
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
