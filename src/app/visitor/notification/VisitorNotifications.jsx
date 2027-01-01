import { parseProjectTimestamp } from '../../../lib/projectClock';
import { useMemo, useState } from 'react';
import { time12 } from '../../../lib/deliveryTime';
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
import { ServiceDayResponse } from './ServiceDayResponse';
import { SplitServiceResponse } from '@/global/components/SplitService/SplitServiceResponse';
import { notificationEntries, notificationId } from '../../../lib/communityNotifications';
import './VisitorNotifications.css';

const toTime = parseProjectTimestamp;

// Parent props come from VisitorApp (src/app/visitor/page.jsx).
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
  splitServices = [],
  onReplyToSplit,
  serviceDayChanges = [],
  onReplyToDayChange,
  lateVisitRequests = [],
  onReplyToLateVisit,
  extraServiceRequests = [],
  onRespondExtraServiceRequest,
  onMarkDatabaseRead,
  onDismissDatabaseNotification,
}) => {
  useReadNotifications(databaseNotifications, onMarkDatabaseRead);

  const entries = useMemo(function buildNotificationList() {
    const adjustments = serviceDayChanges.filter((change) => change.status === 'PENDING').map((change) => ({
      kind: 'adjustment',
      key: `adjustment-${change.changeId}`,
      time: toTime(change.createdAt),
      id: change.changeId,
      data: change,
    }));
    const lateVisits = lateVisitRequests.map((visit) => ({
      kind: 'late-visit',
      key: `late-visit-${visit.oosId}`,
      time: toTime(visit.createdAt),
      id: visit.oosId,
      data: visit,
    }));
    const extraServices = extraServiceRequests.map((request) => ({
      kind: 'extra-service',
      key: `extra-service-${request.extraServiceRequestId}`,
      time: toTime(request.createdAt),
      id: Number(request.extraServiceRequestId),
      data: request,
    }));
    const list = [
      ...notificationEntries(
        databaseNotifications.filter((item) => !['Service Adjustment Request', 'Extra Service Request', 'Late Delivery Request'].includes(item.title)),
        alternateRequests, coverageNotifications, sentInvitations, adjustments,
      ),
      ...extraServices,
      ...lateVisits,
      ...pendingRequests.map((r) => ({ kind: 'req', key: `req-${r.id}`, time: toTime(r.timestamp), id: notificationId(r.id), data: r })),
    ];
    return list.sort((a, b) => b.time - a.time || b.id - a.id);
  }, [databaseNotifications, alternateRequests, coverageNotifications, sentInvitations, pendingRequests, serviceDayChanges, extraServiceRequests, lateVisitRequests]);

  return (
    // Child props go to NotificationLayout (src/global/components/NotificationLayout/NotificationLayout.jsx).
    <NotificationLayout onBack={onBack} count={totalRequests}>
        {/* Child props go to AnimatePresence (motion/react). */}
        <AnimatePresence initial={false}>
          {entries.map((entry) => {
            if (entry.kind === 'extra-service') {
              return <ExtraServiceRequestCard key={entry.key} request={entry.data} onRespond={onRespondExtraServiceRequest} />;
            }
            if (entry.kind === 'late-visit') {
              const visit = entry.data;
              return (
                <motion.article key={entry.key} {...notificationMotion} className={notificationCardClass}>
                  <p className="visitor-notifications-adjustment-request-text">{visit.serviceName} late delivery request</p>
                  <p className="visitor-notifications-text">{visit.residentName} · {visit.serviceDate.slice(0, 10)}</p>
                  <ServiceDayResponse change={{
                    changeId: visit.oosId, status: 'PENDING', visitFrom: visit.lateVisitFrom,
                    visitTo: visit.lateVisitTo, items: [],
                  }} onReply={onReplyToLateVisit} />
                </motion.article>
              );
            }
            if (entry.kind === 'adjustment') {
              return (
                // Child props go to motion.article (motion/react).
                <motion.article key={entry.key} {...notificationMotion} className={notificationCardClass}>
                  <p className="visitor-notifications-adjustment-request-text">{entry.data.serviceName} adjustment request</p>
                  <p className="visitor-notifications-text">{entry.data.serviceDate}</p>
                  {/* Child props go to ServiceDayResponse (src/app/visitor/notification/ServiceDayResponse.jsx). */}
                  <ServiceDayResponse change={entry.data} onReply={onReplyToDayChange} />
                </motion.article>
              );
            }

            if (entry.kind === 'db') {
              // Child props go to DatabaseNotificationCard (src/global/components/NotificationLayout/NotificationLayout.jsx).
              return <DatabaseNotificationCard key={entry.key} {...notificationMotion} notification={entry.data}
                time={entry.time} onDismiss={onDismissDatabaseNotification}>
                {entry.data.splitServiceId && <SplitServiceResponse notification={entry.data}
                  split={splitServices.find((split) => split.splitServiceId === entry.data.splitServiceId)} onReply={onReplyToSplit} />}
              </DatabaseNotificationCard>;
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
              return <SentInvitationCard key={entry.key} invitation={entry.data} label="Coworker" onCancel={onCancelInvitation} />;
            }

            if (entry.kind === 'alt') {
              return (
                // Child props go to AlternateRequestCard (src/global/components/AlternateRequestCard/AlternateRequestCard.jsx).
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
              // Child props go to motion.article (motion/react).
              <motion.article key={entry.key} {...notificationMotion} className={`${notificationCardClass} visitor-notifications-card`}>
                {/* Child props go to NotificationCardHeader (src/global/components/NotificationLayout/NotificationLayout.jsx). */}
                <NotificationCardHeader icon={BellRing} label="Service Request" time={entry.time} />
                <h2 className="visitor-notifications-heading">{req.serviceLabel}</h2>
                <p className="visitor-notifications-from-text">From: {req.residentName}</p>
                <div className="visitor-notifications-panel">
                  {req.residentAddress && (
                    <p className="visitor-notifications-text-2">
                      {/* Child props go to MapPin (lucide-react). */}
                      <MapPin aria-hidden="true" className="visitor-notifications-size-mappin" />
                      {req.residentAddress}
                    </p>
                  )}
                  {req.startDate && (
                    <p className="visitor-notifications-text-2">
                      {/* Child props go to CalendarDays (lucide-react). */}
                      <CalendarDays aria-hidden="true" className="visitor-notifications-size-calendardays" />
                      Starts {new Date(req.startDate).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  )}
                  {req.scheduleGroups.slice(0, 2).map((group, index) => (
                    <div key={index} className="visitor-notifications-text-2">
                      {/* Child props go to Clock (lucide-react). */}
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
          // Child props go to motion.div (motion/react).
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="visitor-notifications-column"
          >
            <div className="visitor-notifications-row">
              {/* Child props go to BellRing (lucide-react). */}
              <BellRing className="visitor-notifications-size-bellring" />
            </div>
            <p className="visitor-notifications-no-notifications-text">No notifications</p>
            <p className="visitor-notifications-text-3">New service and coworker requests will appear here.</p>
          </motion.div>
        )}
    </NotificationLayout>
  );
};

function ExtraServiceRequestCard({ request, onRespond }) {
  const [busy, setBusy] = useState(false);
  const pending = request.status === 'PENDING';

  async function respond(accept) {
    if (busy || !onRespond) return;
    setBusy(true);
    try {
      await onRespond(request.extraServiceRequestId, accept);
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.article {...notificationMotion} className="visitor-notifications-card">
      <NotificationCardHeader icon={BellRing} label="Extra service request" time={toTime(request.createdAt)} />
      <h2 className="visitor-notifications-heading">{request.serviceName || 'Scheduled service'}</h2>
      <p className="visitor-notifications-from-text">From: {request.otherPartyName || 'Resident'}</p>
      <p className="visitor-notifications-text">
        Delivery: {new Date(`${String(request.serviceDate).slice(0, 10)}T00:00:00`).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}
      </p>
      {request.recipientName && <p className="visitor-notifications-text">Deliver extra milk to {request.recipientName} · {request.recipientAddress}</p>}
      <ul className="visitor-notifications-panel">
        {(request.items ?? []).map((item) => (
          <li key={`${item.productId}-${item.productName}`} className="visitor-notifications-text-2">
            {item.productName} · {item.quantity} {item.unit} × Rs. {Number(item.unitPrice).toLocaleString('en-PK')} = Rs. {Number(item.totalPrice).toLocaleString('en-PK')}
          </li>
        ))}
      </ul>
      <p className="visitor-notifications-from-text">Total: Rs. {Number(request.totalAmount).toLocaleString('en-PK')}</p>
      {pending ? (
        <div className="visitor-notifications-grid">
          <button type="button" disabled={busy} onClick={() => void respond(false)} className={notificationDeclineClass}>Decline</button>
          <button type="button" disabled={busy} onClick={() => void respond(true)} className={notificationAcceptClass}>Accept</button>
        </div>
      ) : <p className="visitor-notifications-text">{request.status === 'ACCEPTED' ? 'Accepted' : 'Declined'}</p>}
    </motion.article>
  );
}

