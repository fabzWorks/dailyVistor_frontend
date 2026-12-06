import React, { useEffect, useMemo } from 'react';
import { BellRing, CalendarDays, Clock, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SentInvitationCard } from '@/components/shared/SentInvitationCard';
import { CoverageRequestCard } from '@/components/shared/CoverageRequestCard';
import { AlternateRequestCard } from '@/components/shared/AlternateRequestCard';
import { PaymentAction } from '@/components/shared/PaymentAction';
import {
  DatabaseNotificationCard,
  NotificationCardHeader,
  NotificationLayout,
  notificationAcceptClass,
  notificationCardClass,
  notificationDeclineClass,
} from '@/components/shared/NotificationLayout';

/** "2026-11-25T10:30:00" / Date / number -> milliseconds (0 when it cannot be read) */
const toTime = (value) => {
  if (value instanceof Date) return value.getTime() || 0;
  if (typeof value === 'number') return value;
  return Date.parse(String(value ?? '')) || 0;
};

// one single list: every kind of notification is mixed together and the newest is always on top

const hashId = (s) => Number(String(s).replace(/\D/g, '')) || 0;

export const VisitorNotifications = ({
  onBack,
  totalRequests,
  pendingRequests,
  alternateRequests,
  sentInvitations,
  coverageNotifications = [],
  coverageUserId,
  onCoverageAction,
  onCancelInvitation,
  onAcceptAlternate,
  onRejectAlternate,
  onAccept,
  onReject,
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

  const entries = useMemo(() => {
    const list = [
      ...databaseNotifications.map((n) => ({
        kind: 'db',
        key: `db-${n.notificationId}`,
        time: toTime(n.createdAt),
        id: Number(n.notificationId),
        data: n,
      })),
      ...alternateRequests.map((a) => ({ kind: 'alt', key: `alt-${a.id}`, time: toTime(a.createdAt), id: hashId(a.id), data: a })),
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
      ...pendingRequests.map((r) => ({ kind: 'req', key: `req-${r.id}`, time: toTime(r.timestamp), id: hashId(r.id), data: r })),
    ];
    // newest first (time), then highest id first
    return list.sort((a, b) => b.time - a.time || b.id - a.id);
  }, [databaseNotifications, alternateRequests, coverageNotifications, sentInvitations, pendingRequests]);

  return (
    <NotificationLayout onBack={onBack} count={totalRequests}>
        <AnimatePresence initial={false}>
          {entries.map((entry) => {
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
                  {entry.data.type === 'PAYMENT_REVIEW' && (
                    <PaymentAction paymentId={entry.data.paymentCycleId} status={entry.data.paymentStatus} onUpdated={onPaymentUpdated} visitor />
                  )}
                </DatabaseNotificationCard>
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
              return <SentInvitationCard key={entry.key} invitation={entry.data} label="Coworker" onCancel={onCancelInvitation} />;
            }

            if (entry.kind === 'alt') {
              return (
                <AlternateRequestCard
                  key={entry.key}
                  {...motionProps}
                  request={entry.data}
                  label="Coworker"
                  time={entry.time}
                  onAccept={onAcceptAlternate}
                  onReject={onRejectAlternate}
                />
              );
            }

            const req = entry.data;
            return (
              <motion.article key={entry.key} {...motionProps} className={`${notificationCardClass} border-l-blue-600`}>
                <NotificationCardHeader icon={BellRing} label="Service Request" time={entry.time} />
                <h2 className="text-lg font-bold text-slate-900">{req.serviceLabel}</h2>
                <p className="mt-1.5 text-sm text-slate-600">From: {req.residentName}</p>
                <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                  {req.residentAddress && (
                    <p className="flex items-start gap-2">
                      <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                      {req.residentAddress}
                    </p>
                  )}
                  {req.startDate && (
                    <p className="flex items-start gap-2">
                      <CalendarDays aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      Starts {new Date(req.startDate).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  )}
                  {req.scheduleGroups.slice(0, 2).map((group, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <Clock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                      <p>
                        {group.from} &ndash; {group.to}
                        {group.days.length > 0 && <span> &middot; {group.days.join(', ')}</span>}
                        {group.details && <span> &middot; {group.details}</span>}
                      </p>
                    </div>
                  ))}
                  {req.scheduleGroups.length > 2 && (
                    <p className="text-xs text-slate-500">+ {req.scheduleGroups.length - 2} more groups</p>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={() => onReject(req.id)} className={notificationDeclineClass}>Decline</button>
                  <button type="button" onClick={() => onAccept(req.id)} className={notificationAcceptClass}>Accept</button>
                </div>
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
              <BellRing className="w-8 h-8 text-slate-400" />
            </div>
            <p className="font-semibold text-slate-700 mb-1">No notifications</p>
            <p className="text-sm text-slate-400">New service and coworker requests will appear here.</p>
          </motion.div>
        )}
    </NotificationLayout>
  );
};
