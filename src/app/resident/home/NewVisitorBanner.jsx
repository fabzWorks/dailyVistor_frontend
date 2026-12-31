'use client';

import { useEffect, useState } from 'react';
import { BriefcaseBusiness, X } from 'lucide-react';
import axios from '@/lib/axios';
import './NewVisitorBanner.css';

export function NewVisitorBanner({ residentId }) {
  const [announcements, setAnnouncements] = useState([]);

  useEffect(() => {
    if (!residentId) return;
    let active = true;
    axios.get(`/notification/user/${residentId}`)
      .then((items) => {
        if (active && Array.isArray(items)) {
          setAnnouncements(items.filter((item) => item.type === 'NEW_VISITOR'));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [residentId]);

  async function dismiss(notificationId) {
    try {
      await axios.delete(`/notification/${notificationId}`, { params: { userId: residentId } });
      setAnnouncements((current) => current.filter((item) => item.notificationId !== notificationId));
    } catch {
      // Keep the banner visible if it could not be dismissed on the server.
    }
  }

  if (!announcements.length) return null;

  return (
    <section className="new-visitor-banner-list" aria-label="New visitors in your area">
      {announcements.map((announcement) => (
        <article className="new-visitor-banner" key={announcement.notificationId}>
          <div className="new-visitor-banner-icon" aria-hidden="true"><BriefcaseBusiness size={20} /></div>
          <div className="new-visitor-banner-copy">
            <p className="new-visitor-banner-title">{announcement.title}</p>
            <p className="new-visitor-banner-message">{announcement.message}</p>
          </div>
          <button
            type="button"
            className="new-visitor-banner-close"
            onClick={() => dismiss(announcement.notificationId)}
            aria-label="Dismiss new visitor announcement"
            title="Dismiss"
          >
            <X size={18} />
          </button>
        </article>
      ))}
    </section>
  );
}
