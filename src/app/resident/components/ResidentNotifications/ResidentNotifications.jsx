'use client';

import { projectDateKey, projectTimeMs } from '../../../../lib/projectClock';
import { useEffect, useMemo, useRef } from 'react';
import { Bell } from 'lucide-react';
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

import { ArrivalAlertCard } from '../ArrivalAlertCard/ArrivalAlertCard';
import { notificationEntries } from '../../../../lib/communityNotifications';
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
