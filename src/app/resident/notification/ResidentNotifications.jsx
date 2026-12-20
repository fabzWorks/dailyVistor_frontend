'use client';

import { projectDateKey, projectTimeMs } from '@/lib/projectClock';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCircle2, Navigation } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SentInvitationCard,
  CoverageRequestCard,
  AlternateRequestCard,
  DatabaseNotificationCard,
  NotificationLayout,
  notificationMotion,
  useReadNotifications,
} from '@/global/components';
import { notificationEntries } from '@/lib/communityNotifications';
import { toast } from 'sonner';
import { time12 } from '@/lib/deliveryTime';
import { DeliveryInstruction } from '../home/ResidentHomeDeliveries';
import './ResidentNotifications.css';

const FIRST_SEEN_KEY = 'sv_notif_first_seen_v1';

function useFirstSeen(keys) {
  const store = useRef(null);
  if (store.current === null) {
    try {
      store.current = typeof window === 'undefined' ? {} : JSON.parse(window.localStorage.getItem(FIRST_SEEN_KEY) || '{}');
    } catch {
      store.current = {};
    }
  }

  const signature = keys.join('|');
  const times = useMemo(() => {
    const out = {};
    const now = projectTimeMs();
    keys.forEach((key, i) => {
      if (store.current[key] === undefined) store.current[key] = now + i;
      out[key] = store.current[key];
    });
    return out;
  }, [signature]);

  useEffect(() => {
    try {
      const entries = Object.entries(store.current)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 300);
      window.localStorage.setItem(FIRST_SEEN_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
    }
  }, [signature]);

  return times;
}

export const ResidentNotifications = ({
  totalNotifications,
  alternateRequests,
  sentInvitations,
  coverageNotifications = [],
  coverageUserId,
  onCoverageAction,
  onDismissCoverage,
  onCancelInvitation,
  arrivals,
  onSaveNote,
  onConfirmDelivery,
  onAcceptAlternate,
  onRejectAlternate,
  onBack,
  databaseNotifications = [],
  onMarkDatabaseRead,
  onDismissDatabaseNotification,
}) => {
  useReadNotifications(databaseNotifications, onMarkDatabaseRead);

  const arrivalKeys = arrivals.map((d) => `arrival-${d.subscriptionId}-${String(d.visitStatus).toUpperCase()}-${projectDateKey()}`);
  const firstSeen = useFirstSeen(arrivalKeys);

  const entries = useMemo(function buildNotificationList() {
    const arrivalEntries = arrivals.map((d, i) => ({
        kind: 'arrival',
        key: `arrival-${d.subscriptionId}`,
        time: firstSeen[arrivalKeys[i]] ?? projectTimeMs(),
        id: Number(d.subscriptionId),
        data: d,
    }));
    return notificationEntries(databaseNotifications, alternateRequests, coverageNotifications, sentInvitations, arrivalEntries)
      .sort((a, b) => b.time - a.time || b.id - a.id);
  }, [databaseNotifications, arrivals, alternateRequests, coverageNotifications, sentInvitations, firstSeen]);

  return (
    <NotificationLayout onBack={onBack} count={totalNotifications}>
        <AnimatePresence initial={false}>
          {entries.map((entry, index) => {
            if (entry.kind === 'db') {
              return (
                <DatabaseNotificationCard
                  key={entry.key}
                  {...notificationMotion}
                  notification={entry.data}
                  time={entry.time}
                  onDismiss={onDismissDatabaseNotification}
                />
              );
            }

            if (entry.kind === 'arrival') {
              return (
                <motion.div key={entry.key} {...notificationMotion}>
                  <ArrivalAlertCard delivery={entry.data} onSaveNote={onSaveNote} onConfirm={onConfirmDelivery} index={index} />
                </motion.div>
              );
            }

            if (entry.kind === 'coverage') {
              return (
                <motion.div key={entry.key} {...notificationMotion}>
                  <CoverageRequestCard
                    request={entry.data.request}
                    services={entry.data.services}
                    userId={coverageUserId}
                    onAction={onCoverageAction}
                    onDismiss={onDismissCoverage && (() => onDismissCoverage(entry.data.key))}
                    notificationTime={entry.time}
                  />
                </motion.div>
              );
            }

            if (entry.kind === 'sent-invitation') {
              return <SentInvitationCard key={entry.key} invitation={entry.data} label="Neighbour" onCancel={onCancelInvitation} />;
            }

            if (entry.kind === 'alt') {
              return (
                <AlternateRequestCard
                  key={entry.key}
                  {...notificationMotion}
                  request={entry.data}
                  time={entry.time}
                  onAccept={onAcceptAlternate}
                  onReject={onRejectAlternate}
                />
              );
            }

            return null;
          })}
        </AnimatePresence>

        {entries.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="resident-notifications-column"
          >
            <div className="resident-notifications-row">
              <Bell className="resident-notifications-size-bell" />
            </div>
            <p className="resident-notifications-no-notifications-text">No notifications</p>
            <p className="resident-notifications-text-3">Updates about your deliveries and requests will appear here.</p>
          </motion.div>
        )}
    </NotificationLayout>
  );
};

const ArrivalAlertCard = ({ delivery, onSaveNote, onConfirm, index }) => {
  const [busy, setBusy] = useState(false);
  const visitor = delivery.providerName || 'Your visitor';
  const arrived = String(delivery.visitStatus).toUpperCase() === 'ARRIVED';

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm(delivery.subscriptionId);
      toast.success('Delivery completed');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Confirm nahi hui');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`arrival-alert-card-panel ${arrived ? 'arrival-alert-card-panel-arrived' : 'arrival-alert-card-panel-not-arrived'}`}
    >
      <div className="arrival-alert-card-row">
        <div
          className={`arrival-alert-card-row-2 ${arrived ? 'arrival-alert-card-panel-arrived-2' : 'arrival-alert-card-panel-not-arrived-2'}`}
        >
          <Navigation className={`arrival-alert-card-size-navigation ${arrived ? 'arrival-alert-card-navigation-arrived' : 'arrival-alert-card-navigation-not-arrived'}`} />
        </div>
        <div className="arrival-alert-card-panel-2">
          <p className="arrival-alert-card-text">{arrived ? `${visitor} has arrived` : `${visitor} is on the way`}</p>
          <p className="arrival-alert-card-text-2">
            {delivery.serviceName} · {time12(delivery.visitTime)} – {time12(delivery.visitEndTime)}
          </p>
        </div>
      </div>

      {arrived && (
        <button
          onClick={confirm}
          disabled={busy}
          className="arrival-alert-card-ok-delivery-received-button"
        >
          <CheckCircle2 className="arrival-alert-card-size-checkcircle2" /> OK - delivery received
        </button>
      )}

      <div className="arrival-alert-card-panel-3">
        <DeliveryInstruction delivery={delivery} onSaveNote={onSaveNote} disabled={busy} />
      </div>
    </motion.div>
  );
};
