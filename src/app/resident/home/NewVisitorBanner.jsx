'use client';

import { useEffect, useState } from 'react';
import { BriefcaseBusiness, Mail, MapPin, Package, Phone, X } from 'lucide-react';
import { toast } from 'sonner';
import axios from '@/lib/axios';
import './NewVisitorBanner.css';

const visitorAds = ['NEW_VISITOR', 'TOP_RATED_VISITOR'];

export function NewVisitorBanner({ userId, notifications, onSelectProvider, onDismiss }) {
  const [announcements, setAnnouncements] = useState([]);
  const usesDashboardNotifications = notifications != null;

  useEffect(() => {
    if (!userId || usesDashboardNotifications) return;
    const controller = new AbortController();
    const refresh = () => axios.get(`/notification/user/${userId}`, { signal: controller.signal })
      .then((items) => { if (!controller.signal.aborted) setAnnouncements(items); }).catch(() => {});
    void refresh();
    const interval = window.setInterval(refresh, 15000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [usesDashboardNotifications, userId]);

  const ads = (notifications ?? announcements).filter((item) =>
    visitorAds.includes(item.type) || (usesDashboardNotifications && item.type === 'SIMPLE_AD'));

  async function dismiss(id) {
    if (onDismiss) {
      await onDismiss(id);
    } else {
      await axios.delete(`/notification/${id}`, { params: { userId } });
      setAnnouncements((current) => current.filter((item) => item.notificationId !== id));
    }
  }

  if (!ads.length) return null;

  return (
    <section className="new-visitor-banner-list" aria-label="Visitors offering service in your area">
      {ads.map((announcement) => (
        <VisitorAdvertisementCard key={announcement.notificationId} announcement={announcement}
          userId={userId} onSelectProvider={onSelectProvider} onDismiss={dismiss} />
      ))}
    </section>
  );
}

export function VisitorAdvertisementCard({ announcement, userId, onSelectProvider, onDismiss }) {
  const [details, setDetails] = useState(null);
  const [error, setError] = useState('');
  const [dismissing, setDismissing] = useState(false);
  const { notificationId } = announcement;

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    axios.get(`/notification/${notificationId}/visitor-details`, { params: { userId }, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setDetails(data); })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [notificationId, userId]);

  async function dismiss() {
    setDismissing(true);
    try {
      await onDismiss(notificationId);
    } catch (failure) {
      toast.error(failure.message);
      setDismissing(false);
    }
  }

  return (
    <article className="new-visitor-banner">
      <span className="new-visitor-banner-icon" aria-hidden="true">
        {details?.userImage ? <img src={details.userImage} alt="" /> : <BriefcaseBusiness size={20} />}
      </span>
      <div className="new-visitor-banner-copy">
        <h2 className="new-visitor-banner-title">{announcement.title}</h2>
        <p className="new-visitor-banner-message">{announcement.message}</p>
        {!details && <p className="new-visitor-banner-message" role="status">{error || 'Loading visitor details…'}</p>}
        {details && (
          <div className="new-visitor-banner-details">
            <strong>{details.providerName} · {details.serviceName}</strong>
            <span className="new-visitor-banner-detail-line">
              <MapPin size={15} aria-hidden="true" />
              {details.distanceKm != null && `${Number(details.distanceKm).toFixed(2)} km away · `}
              {details.serviceRadiusKm} km service radius
            </span>
            {(details.area || details.city) && <span>{[details.area, details.city].filter(Boolean).join(', ')}</span>}
            {details.contactNo && <span className="new-visitor-banner-detail-line"><Phone size={15} aria-hidden="true" />{details.contactNo}</span>}
            {details.userEmail && <span className="new-visitor-banner-detail-line"><Mail size={15} aria-hidden="true" />{details.userEmail}</span>}
            {details.serviceSchedule?.map((shift, index) => (
              <span key={index}>{shift.label || shift.days} · {String(shift.startTime).slice(0, 5)}–{String(shift.endTime).slice(0, 5)}</span>
            ))}
            <span>{details.ratingCount > 0
              ? `Average rating ${Number(details.rating).toFixed(1)} / 5 (${details.ratingCount})` : 'No ratings yet'}</span>
            {!!details.priceList?.length && (
              <div className="new-visitor-banner-details">
                <strong className="new-visitor-banner-detail-line"><Package size={15} aria-hidden="true" /> Products and prices</strong>
                {details.priceList.map((item) => (
                  <div className="new-visitor-banner-product-row" key={item.productName}>
                    <span>{item.productName}</span>
                    <b>Rs. {Number(item.price).toLocaleString('en-PK')} / {item.unit}</b>
                  </div>
                ))}
              </div>
            )}
            {onSelectProvider && (
              <button type="button" className="new-visitor-banner-subscribe" disabled={dismissing}
                onClick={() => onSelectProvider(details, announcement)}>
                Subscribe to this visitor
              </button>
            )}
          </div>
        )}
      </div>
      {onDismiss && (
        <button type="button" className="new-visitor-banner-close" onClick={dismiss} disabled={dismissing}
          aria-label="Dismiss visitor advertisement">
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </article>
  );
}
