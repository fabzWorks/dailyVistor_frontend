'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, Bell, Navigation, Settings, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DeliveryInstruction } from '@/components/resident/DeliveryInstruction';
import { PaymentAction } from '@/components/shared/PaymentAction';
import { SentInvitationCard } from '@/components/shared/SentInvitationCard';
import { CoverageRequestCard } from '@/components/shared/CoverageRequestCard';
import { AlternateRequestCard } from '@/components/shared/AlternateRequestCard';
import {
  DatabaseNotificationCard,
  NotificationCardHeader,
  NotificationLayout,
  notificationCardClass,
} from '@/components/shared/NotificationLayout';

import { toast } from 'sonner';

import { time12 } from '@/utils/deliveryTime';

/** "2026-11-25T10:30:00" / Date / number -> milliseconds (0 when it cannot be read) */
const toTime = (value) => {
  if (value instanceof Date) return value.getTime() || 0;
  if (typeof value === 'number') return value;
  return Date.parse(String(value ?? '')) || 0;
};

const FIRST_SEEN_KEY = 'sv_notif_first_seen_v1';

/**
 * Some cards (visitor arriving, request answered) have no created-at time in the database.
 * This remembers the moment this browser FIRST saw each card, so a brand-new card gets "now"
 * and lands at the very top of the list, and keeps its place after a refresh.
 */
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
    const now = Date.now();
    keys.forEach((key, i) => {
      if (store.current[key] === undefined) store.current[key] = now + i;
      out[key] = store.current[key];
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  useEffect(() => {
    try {
      const entries = Object.entries(store.current)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 300);
      window.localStorage.setItem(FIRST_SEEN_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      /* ignore */
    }
  }, [signature]);

  return times;
}

/**
 * "Your visitor is almost here / has arrived". The resident leaves an instruction for the visitor
 * (the visitor can only read it) and, once the visitor has arrived, confirms with OK.
 */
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
      className={`rounded-2xl border-l-4 bg-white p-4 shadow-sm ${arrived ? 'border-l-green-500' : 'border-l-orange-500'}`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${arrived ? 'bg-green-100' : 'bg-orange-100'}`}
        >
          <Navigation className={`h-5 w-5 ${arrived ? 'text-green-600' : 'text-orange-600'}`} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900">{arrived ? `${visitor} has arrived` : `${visitor} is on the way`}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {delivery.serviceName} · {time12(delivery.visitTime)} – {time12(delivery.visitEndTime)}
          </p>
        </div>
      </div>

      {arrived && (
        <button
          onClick={confirm}
          disabled={busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 py-3 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-60"
        >
          <CheckCircle2 className="h-4 w-4" /> OK - delivery received
        </button>
      )}

      <div className="mt-4 border-t border-slate-100 pt-4">
        <DeliveryInstruction delivery={delivery} onSaveNote={onSaveNote} disabled={busy} />
      </div>
    </motion.div>
  );
};

const numericId = (s) => Number(String(s).replace(/\D/g, '')) || 0;
const todayKey = () => new Date().toISOString().slice(0, 10);

export const ResidentNotifications = ({
  notifications,
  totalNotifications,
  alternateRequests,
  sentInvitations,
  coverageNotifications = [],
  coverageUserId,
  onCoverageAction,
  onCancelInvitation,
  arrivals,
  onSaveNote,
  onConfirmDelivery,
  onAcceptAlternate,
  onRejectAlternate,
  onBack,
  databaseNotifications = [],
  onPaymentUpdated,
  onMarkDatabaseRead,
  onDismissDatabaseNotification,
}) => {
  const unreadDb = databaseNotifications.filter((n) => !Boolean(n.isRead));

  // No "Read" button: unread ones are marked read by themselves a few seconds after they are on screen.
  const unreadIds = unreadDb.map((n) => n.notificationId).join(',');
  useEffect(() => {
    if (!unreadIds || !onMarkDatabaseRead) return;
    const timer = window.setTimeout(() => {
      unreadIds.split(',').forEach((id) => onMarkDatabaseRead(Number(id)));
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [unreadIds, onMarkDatabaseRead]);

  // cards that have no created-at time in the database: remember when each one first appeared
  const arrivalKeys = arrivals.map((d) => `arrival-${d.subscriptionId}-${String(d.visitStatus).toUpperCase()}-${todayKey()}`);
  const responseKeys = notifications.map((n) => `resp-${n.id}-${n.status}`);
  const firstSeen = useFirstSeen([...arrivalKeys, ...responseKeys]);

  const entries = useMemo(() => {
    const list = [
      ...databaseNotifications.map((n) => ({
        kind: 'db',
        key: `db-${n.notificationId}`,
        time: toTime(n.createdAt),
        id: Number(n.notificationId),
        data: n,
      })),
      ...arrivals.map((d, i) => ({
        kind: 'arrival',
        key: `arrival-${d.subscriptionId}`,
        time: firstSeen[arrivalKeys[i]] ?? Date.now(),
        id: Number(d.subscriptionId),
        data: d,
      })),
      ...alternateRequests.map((a) => ({ kind: 'alt', key: `alt-${a.id}`, time: toTime(a.createdAt), id: numericId(a.id), data: a })),
      ...coverageNotifications.map((group) => ({
        kind: 'coverage',
        key: `coverage-${group.key}`,
        time: toTime(group.request.respondedAt || group.request.createdAt),
        id: group.request.decisionId,
        data: group,
      })),
      ...sentInvitations.map((invitation) => ({
        kind: 'sent-invitation',
        key: `sent-invitation-${invitation.invitationId}`,
        time: toTime(invitation.respondedAt || invitation.createdAt),
        id: invitation.invitationId,
        data: invitation,
      })),
      ...notifications.map((n, i) => ({
        kind: 'resp',
        key: `resp-${n.id}`,
        time: firstSeen[responseKeys[i]] ?? toTime(n.timestamp),
        id: numericId(n.id),
        data: n,
      })),
    ];
    // newest first (time), then highest id first - a new notification always lands on the very top
    return list.sort((a, b) => b.time - a.time || b.id - a.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [databaseNotifications, arrivals, alternateRequests, coverageNotifications, sentInvitations, notifications, firstSeen]);

  return (
    <NotificationLayout onBack={onBack} count={totalNotifications}>
        <AnimatePresence initial={false}>
          {entries.map((entry, index) => {
            const motionProps = {
              layout: true,
              initial: { opacity: 0, y: -16 },
              animate: { opacity: 1, y: 0 },
              exit: { opacity: 0, x: 40 },
              transition: { duration: 0.2 },
            };

            if (entry.kind === 'db') {
              return (
                <DatabaseNotificationCard
                  key={entry.key}
                  {...motionProps}
                  notification={entry.data}
                  time={entry.time}
                  onDismiss={onDismissDatabaseNotification}
                >
                  {entry.data.type === 'PAYMENT_DUE' && (
                    <PaymentAction paymentId={entry.data.paymentCycleId} status={entry.data.paymentStatus} onUpdated={onPaymentUpdated} />
                  )}
                </DatabaseNotificationCard>
              );
            }

            if (entry.kind === 'arrival') {
              return (
                <motion.div
                  key={entry.key}
                  layout
                  initial={motionProps.initial}
                  animate={motionProps.animate}
                  exit={motionProps.exit}
                  transition={motionProps.transition}
                >
                  <ArrivalAlertCard delivery={entry.data} onSaveNote={onSaveNote} onConfirm={onConfirmDelivery} index={index} />
                </motion.div>
              );
            }

            if (entry.kind === 'coverage') {
              return (
                <motion.div key={entry.key} {...motionProps}>
                  <CoverageRequestCard
                    request={entry.data.request}
                    services={entry.data.services}
                    userId={coverageUserId}
                    onAction={onCoverageAction}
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
                  {...motionProps}
                  request={entry.data}
                  time={entry.time}
                  onAccept={onAcceptAlternate}
                  onReject={onRejectAlternate}
                />
              );
            }

            const notif = entry.data;
            const accepted = notif.status === 'accepted';
            return (
              <motion.article key={entry.key} {...motionProps} className={`${notificationCardClass} border-l-blue-600`}>
                <NotificationCardHeader icon={Settings} label="Service Update" time={entry.time} />
                <h2 className="text-lg font-bold text-slate-900">{accepted ? 'Service Accepted' : 'Service Declined'}</h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  {accepted
                    ? `${notif.providerName} has accepted your ${notif.serviceLabel} request.`
                    : `${notif.providerName} could not accept your ${notif.serviceLabel} request. Please try another provider.`}
                </p>
                {accepted && (
                  <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                    {notif.startDate && (
                      <p>Starts {new Date(notif.startDate).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })}</p>
                    )}
                    {notif.residentAddress && (
                      <p className="flex items-start gap-2">
                        <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                        {notif.residentAddress}
                      </p>
                    )}
                    {notif.scheduleGroups?.map((group, index) => (
                      <div key={index} className="flex items-start gap-2">
                        <Clock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                        <p>
                          {group.from} &ndash; {group.to}
                          {group.days.length > 0 && <span> &middot; {group.days.join(', ')}</span>}
                          {group.details && <span> &middot; {group.details}</span>}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </motion.article>
            );
          })}
        </AnimatePresence>

        {entries.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-16 text-center"
          >
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-3">
              <Bell className="w-8 h-8 text-slate-400" />
            </div>
            <p className="font-semibold text-slate-700 mb-1">No notifications</p>
            <p className="text-sm text-slate-400">Updates about your deliveries and requests will appear here.</p>
          </motion.div>
        )}
    </NotificationLayout>
  );
};
