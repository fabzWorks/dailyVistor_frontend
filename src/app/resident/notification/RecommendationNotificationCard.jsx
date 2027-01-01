'use client';

import { useEffect, useState } from 'react';
import { MapPin, Phone, Mail, Star, PackageCheck } from 'lucide-react';
import { motion } from 'motion/react';
import axios from '@/lib/axios';
import { Initials } from '@/global/components';
import { NotificationCardHeader } from '@/global/components/NotificationLayout/NotificationLayout';
import './RecommendationNotificationCard.css';

export function RecommendationNotificationCard({ notification, residentUserId, time, onAccept, onDismiss, ...motionProps }) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!notification.recommendationId || !residentUserId) {
      setError('Recommendation details are missing.');
      setLoading(false);
      return undefined;
    }
    axios.get(`/recommendations/${notification.recommendationId}`, { params: { recipientUserId: Number(residentUserId) } })
      .then((result) => { if (!cancelled) setDetails(result); })
      .catch((cause) => { if (!cancelled) setError(cause.message || 'Visitor details load nahi huay.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [notification.recommendationId, residentUserId]);

  async function continueToBooking() {
    if (!details || accepting) return;
    setAccepting(true);
    try {
      await onAccept?.(details, notification);
    } finally {
      setAccepting(false);
    }
  }

  const location = [details?.area, details?.addressLine, details?.city, details?.province].filter(Boolean).join(', ');
  return (
    <motion.article {...motionProps} className="recommendation-notification-card">
      <NotificationCardHeader
        icon={PackageCheck}
        label={details?.isReplacement ? 'Replacement recommendation' : 'Neighbour recommendation'}
        time={time}
        unread={!Boolean(notification.isRead)}
        onDismiss={onDismiss && (() => onDismiss(notification.notificationId))}
      />
      <h2 className="recommendation-notification-title">{notification.title || 'Visitor Recommendation'}</h2>
      <p className="recommendation-notification-message">{notification.message}</p>

      {loading ? <p className="recommendation-notification-hint">Visitor details load ho rahi hain...</p> : null}
      {error ? <p className="recommendation-notification-error">{error}</p> : null}
      {details && (
        <>
          <div className="recommendation-notification-provider">
            {details.userImage ? (
              // Visitor profile images are saved as app image URLs.
              <img src={details.userImage} alt="" className="recommendation-notification-avatar" />
            ) : <Initials name={details.providerName} className="recommendation-notification-avatar-fallback" />}
            <div className="recommendation-notification-provider-info">
              <strong>{details.providerName}</strong>
              <span>{details.serviceName}</span>
              <span className="recommendation-notification-rating"><Star size={15} fill="currentColor" /> {Number(details.rating || 0).toFixed(1)} / 5 · {details.ratingCount} ratings</span>
            </div>
          </div>

          <div className="recommendation-notification-details">
            <p><MapPin size={16} /> <span>{location || 'Location not added'} · {details.serviceRadiusKm} km service radius</span></p>
            {details.contactNo && <p><Phone size={16} /> <span>{details.contactNo}</span></p>}
            {details.userEmail && <p><Mail size={16} /> <span>{details.userEmail}</span></p>}
            {!!details.serviceSchedule?.length && details.serviceSchedule.map((shift, index) => (
              <p key={`${shift.days}-${shift.startTime}-${index}`}>
                <PackageCheck size={16} />
                <span>{shift.label || shift.days}: {String(shift.startTime).slice(0, 5)} – {String(shift.endTime).slice(0, 5)}</span>
              </p>
            ))}
          </div>

          {!!details.priceList?.length && (
            <div className="recommendation-notification-prices">
              <strong>Services and prices</strong>
              {details.priceList.map((price) => (
                <p key={price.productName}>{price.productName} <span>Rs. {Number(price.price).toLocaleString('en-PK')} / {price.unit}</span></p>
              ))}
            </div>
          )}

          <button type="button" className="recommendation-notification-accept" onClick={continueToBooking} disabled={accepting}>
            {accepting ? 'Opening booking...' : details.serviceStartOn ? 'Subscribe to this visitor' : details.isReplacement ? 'View service summary' : 'Accept recommendation · Book this visitor'}
          </button>
        </>
      )}
    </motion.article>
  );
}
