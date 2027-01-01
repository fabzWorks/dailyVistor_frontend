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
import { SplitServiceResponse } from '@/global/components/SplitService/SplitServiceResponse';
import { notificationEntries } from '@/lib/communityNotifications';
import { toast } from 'sonner';
import { time12 } from '@/lib/deliveryTime';
import { DeliveryInstruction } from '../home/DeliveryInstruction';
import { RecommendationNotificationCard } from './RecommendationNotificationCard';
import { VisitorAdvertisementCard } from '../home/NewVisitorBanner';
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

// Parent props come from ResidentApp (src/app/resident/page.jsx).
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
  onRateDelivery,
  onAcceptAlternate,
  onRejectAlternate,
  onBack,
  databaseNotifications = [],
  splitServices = [],
  onReplyToSplit,
  onMarkDatabaseRead,
  onDismissDatabaseNotification,
  residentUserId,
  onAcceptRecommendation,
  onSelectAdvertisedProvider,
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
    // Child props go to NotificationLayout (src/global/components/NotificationLayout/NotificationLayout.jsx).
    <NotificationLayout onBack={onBack} count={totalNotifications}>
        {/* Child props go to AnimatePresence (motion/react). */}
        <AnimatePresence initial={false}>
          {entries.map((entry, index) => {
            if (entry.kind === 'db') {
              if (['SIMPLE_AD', 'TOP_RATED_VISITOR'].includes(entry.data.type)) {
                return (
                  <motion.div key={entry.key} {...notificationMotion}>
                    <VisitorAdvertisementCard announcement={entry.data} userId={residentUserId}
                      onSelectProvider={onSelectAdvertisedProvider} onDismiss={onDismissDatabaseNotification} />
                  </motion.div>
                );
              }
              if (entry.data.type === 'RECOMMENDATION') {
                return (
                  <RecommendationNotificationCard
                    key={entry.key}
                    {...notificationMotion}
                    notification={entry.data}
                    residentUserId={residentUserId}
                    time={entry.time}
                    onAccept={onAcceptRecommendation}
                    onDismiss={onDismissDatabaseNotification}
                  />
                );
              }
              return (
                // Child props go to DatabaseNotificationCard (src/global/components/NotificationLayout/NotificationLayout.jsx).
                <DatabaseNotificationCard
                  key={entry.key}
                  {...notificationMotion}
                  notification={entry.data}
                  time={entry.time}
                  onDismiss={onDismissDatabaseNotification}
                >
                  {entry.data.splitServiceId && <SplitServiceResponse notification={entry.data}
                    split={splitServices.find((split) => split.splitServiceId === entry.data.splitServiceId)} onReply={onReplyToSplit} />}
                </DatabaseNotificationCard>
              );
            }

            if (entry.kind === 'arrival') {
              return (
                // Child props go to motion.div (motion/react).
                <motion.div key={entry.key} {...notificationMotion}>
                  {/* Child props go to ArrivalAlertCard (ResidentNotifications.jsx). */}
                  <ArrivalAlertCard delivery={entry.data} onSaveNote={onSaveNote} onConfirm={onConfirmDelivery} onRate={onRateDelivery} index={index} />
                </motion.div>
              );
            }

            if (entry.kind === 'coverage') {
              return (
                // Child props go to motion.div (motion/react).
                <motion.div key={entry.key} {...notificationMotion}>
                  {/* Child props go to CoverageRequestCard (src/global/components/CoverageRequestCard/CoverageRequestCard.jsx). */}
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
              // Child props go to SentInvitationCard (src/global/components/SentInvitationCard/SentInvitationCard.jsx).
              return <SentInvitationCard key={entry.key} invitation={entry.data} label="Neighbour" onCancel={onCancelInvitation} />;
            }

            if (entry.kind === 'alt') {
              return (
                // Child props go to AlternateRequestCard (src/global/components/AlternateRequestCard/AlternateRequestCard.jsx).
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
          // Child props go to motion.div (motion/react).
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="resident-notifications-column"
          >
            <div className="resident-notifications-row">
              {/* Child props go to Bell (lucide-react). */}
              <Bell className="resident-notifications-size-bell" />
            </div>
            <p className="resident-notifications-no-notifications-text">No notifications</p>
            <p className="resident-notifications-text-3">Updates about your deliveries and requests will appear here.</p>
          </motion.div>
        )}
    </NotificationLayout>
  );
};

// Parent props come from ResidentNotifications (ResidentNotifications.jsx).
const ArrivalAlertCard = ({ delivery, onSaveNote, onConfirm, onRate, index }) => {
  const [busy, setBusy] = useState(false);
  const visitor = delivery.providerName || 'Your visitor';
  const arrived = String(delivery.visitStatus).toUpperCase() === 'ARRIVED';

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm(delivery.subscriptionId);
      toast.success('Delivery completed');
      onRate?.(delivery);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Confirm nahi hui');
    } finally {
      setBusy(false);
    }
  };

  return (
    // Child props go to motion.div (motion/react).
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
          {/* Child props go to Navigation (lucide-react). */}
          <Navigation className={`arrival-alert-card-size-navigation ${arrived ? 'arrival-alert-card-navigation-arrived' : 'arrival-alert-card-navigation-not-arrived'}`} />
        </div>
        <div className="arrival-alert-card-panel-2">
          <p className="arrival-alert-card-text">{arrived ? `${visitor} has arrived` : `${visitor} is on the way`}</p>
          <p className="arrival-alert-card-text-2">
            {delivery.serviceName} Â· {time12(delivery.visitTime)} â€“ {time12(delivery.visitEndTime)}
          </p>
        </div>
      </div>

      {arrived && (
        <button
          onClick={confirm}
          disabled={busy}
          className="arrival-alert-card-ok-delivery-received-button"
        >
          {/* Child props go to CheckCircle2 (lucide-react). */}
          <CheckCircle2 className="arrival-alert-card-size-checkcircle2" /> OK - delivery received
        </button>
      )}

      <div className="arrival-alert-card-panel-3">
        {/* Child props go to DeliveryInstruction (src/app/resident/home/DeliveryInstruction.jsx). */}
        <DeliveryInstruction delivery={delivery} onSaveNote={onSaveNote} disabled={busy} />
      </div>
    </motion.div>
  );
};

