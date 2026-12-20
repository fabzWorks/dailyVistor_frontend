import { parseProjectTimestamp } from '../../../../lib/projectClock';
import { useMemo } from 'react';
import { time12 } from '../../../../lib/deliveryTime';
import { BellRing, CalendarDays, Clock, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SentInvitationCard,
  CoverageRequestCard,
  AlternateRequestCard,
  DatabaseNotificationCard,
  NotificationCardHeader,
  NotificationLayout,
  notificationAcceptClass,
  notificationCardClass,
  notificationDeclineClass,
  notificationMotion,
  useReadNotifications,
} from '@/global/components';
import { ServiceDayResponse } from '../ServiceDayResponse/ServiceDayResponse';
import { notificationEntries, notificationId } from '../../../../lib/communityNotifications';
import './VisitorNotifications.css';

const toTime = parseProjectTimestamp;

export const VisitorNotifications = ({
  onBack,
  totalRequests,
  pendingRequests,
  alternateRequests,
  sentInvitations,
  coverageNotifications = [],
  coverageUserId,
  onCoverageAction,
  onDismissCoverage,
  onCancelInvitation,
  onAcceptAlternate,
  onRejectAlternate,
  onAccept,
  onReject,
  databaseNotifications = [],
  serviceDayChanges = [],
  onReplyToDayChange,
  onMarkDatabaseRead,
  onDismissDatabaseNotification,
}) => {
  useReadNotifications(databaseNotifications, onMarkDatabaseRead);

  const entries = useMemo(function buildNotificationList() {
    const adjustments = serviceDayChanges.map((change) => ({
      kind: 'adjustment',
      key: `adjustment-${change.changeId}`,
      time: toTime(change.createdAt),
      id: change.changeId,
      data: change,
    }));
    const list = [
      ...notificationEntries(
        databaseNotifications.filter((item) => item.title !== 'Service Adjustment Request'),
        alternateRequests, coverageNotifications, sentInvitations, adjustments,
      ),
      ...pendingRequests.map((r) => ({ kind: 'req', key: `req-${r.id}`, time: toTime(r.timestamp), id: notificationId(r.id), data: r })),
    ];
    return list.sort((a, b) => b.time - a.time || b.id - a.id);
  }, [databaseNotifications, alternateRequests, coverageNotifications, sentInvitations, pendingRequests, serviceDayChanges]);

  return (
    <NotificationLayout onBack={onBack} count={totalRequests}>
        <AnimatePresence initial={false}>
          {entries.map((entry) => {
            if (entry.kind === 'adjustment') {
              return (
                <motion.article key={entry.key} {...notificationMotion} className={notificationCardClass}>
                  <p className="visitor-notifications-adjustment-request-text">{entry.data.serviceName} adjustment request</p>
                  <p className="visitor-notifications-text">{entry.data.serviceDate}</p>
                  <ServiceDayResponse change={entry.data} onReply={onReplyToDayChange} />
                </motion.article>
              );
            }

            if (entry.kind === 'db') {
              return <DatabaseNotificationCard key={entry.key} {...notificationMotion} notification={entry.data}
                time={entry.time} onDismiss={onDismissDatabaseNotification} />;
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
              return <SentInvitationCard key={entry.key} invitation={entry.data} label="Coworker" onCancel={onCancelInvitation} />;
            }

            if (entry.kind === 'alt') {
              return (
                <AlternateRequestCard
                  key={entry.key}
                  {...notificationMotion}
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
              <motion.article key={entry.key} {...notificationMotion} className={`${notificationCardClass} visitor-notifications-card`}>
                <NotificationCardHeader icon={BellRing} label="Service Request" time={entry.time} />
                <h2 className="visitor-notifications-heading">{req.serviceLabel}</h2>
                <p className="visitor-notifications-from-text">From: {req.residentName}</p>
                <div className="visitor-notifications-panel">
                  {req.residentAddress && (
                    <p className="visitor-notifications-text-2">
                      <MapPin aria-hidden="true" className="visitor-notifications-size-mappin" />
                      {req.residentAddress}
                    </p>
                  )}
                  {req.startDate && (
                    <p className="visitor-notifications-text-2">
                      <CalendarDays aria-hidden="true" className="visitor-notifications-size-calendardays" />
                      Starts {new Date(req.startDate).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  )}
                  {req.scheduleGroups.slice(0, 2).map((group, index) => (
                    <div key={index} className="visitor-notifications-text-2">
                      <Clock aria-hidden="true" className="visitor-notifications-size-clock" />
                      <p>
                        {time12(group.from)} &ndash; {time12(group.to)}
                        {group.days.length > 0 && <span> &middot; {group.days.join(', ')}</span>}
                        {group.details && <span> &middot; {group.details}</span>}
                      </p>
                    </div>
                  ))}
                  {req.scheduleGroups.length > 2 && (
                    <p className="visitor-notifications-more-groups-text">+ {req.scheduleGroups.length - 2} more groups</p>
                  )}
                </div>
                <div className="visitor-notifications-grid">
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
            className="visitor-notifications-column"
          >
            <div className="visitor-notifications-row">
              <BellRing className="visitor-notifications-size-bellring" />
            </div>
            <p className="visitor-notifications-no-notifications-text">No notifications</p>
            <p className="visitor-notifications-text-3">New service and coworker requests will appear here.</p>
          </motion.div>
        )}
    </NotificationLayout>
  );
};
