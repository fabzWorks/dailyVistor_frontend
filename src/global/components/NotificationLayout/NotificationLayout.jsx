import { projectTimeMs } from '../../../lib/projectClock';
import { useEffect } from 'react';
import { ArrowLeft, Banknote, Bell, Clock, Luggage, MapPin, Settings, X } from 'lucide-react';
import { motion } from 'motion/react';
import { time12 } from '../../../lib/deliveryTime';
import './NotificationLayout.css';

export const notificationCardClass = 'notification-layout-notificationcard';
export const notificationDeclineClass = 'notification-layout-notificationdecline';
export const notificationAcceptClass = 'notification-layout-notificationaccept';

export const notificationMotion = {
  layout: true,
  initial: { opacity: 0, y: -16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, x: 40 },
  transition: { duration: 0.2 },
};

export function useReadNotifications(databaseNotifications, onMarkDatabaseRead) {
  const unreadIds = databaseNotifications.filter((n) => !n.isRead).map((n) => n.notificationId).join(',');
  useEffect(function markVisibleNotificationsRead() {
    if (!unreadIds || !onMarkDatabaseRead) return;
    const timer = window.setTimeout(() => {
      unreadIds.split(',').forEach((id) => onMarkDatabaseRead(Number(id)));
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [unreadIds, onMarkDatabaseRead]);
}

export function notificationTimeAgo(time) {
  if (!time || !Number.isFinite(time)) return '';
  const minutes = Math.floor((projectTimeMs() - time) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function NotificationLayout({ onBack, count, children }) {
  return (
    <section className="notification-layout-notifications-section" aria-label="Notifications">
      <header className="notification-layout-header">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="notification-layout-button"
        >
          <ArrowLeft className="notification-layout-size-arrowleft" />
        </button>
        <h1 className="notification-layout-notifications-title">Notifications</h1>
        {count > 0 && (
          <span className="notification-layout-new-label">{count} new</span>
        )}
      </header>
      <div className="notification-layout-panel">
        <div className="notification-layout-panel-2">{children}</div>
      </div>
    </section>
  );
}

export function NotificationCardHeader({ icon: Icon, label, time, onDismiss, accent = 'notification-layout-accent', unread }) {
  return (
    <div className="notification-layout-row">
      <div className={`notification-layout-row-2 ${accent}`}>
        <Icon aria-hidden="true" className="notification-layout-size-icon" />
        <span>{label}</span>
        {unread && <span className="notification-layout-unread-label" aria-label="Unread" />}
      </div>
      <div className="notification-layout-row-3">
        {Boolean(time) && <span className="notification-layout-label">{notificationTimeAgo(time)}</span>}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="notification-layout-button-2"
          >
            <X className="notification-layout-size-x" />
          </button>
        )}
      </div>
    </div>
  );
}

export function DatabaseNotificationCard({ notification, time, onDismiss, children, ...motionProps }) {
  const isCoverageUpdate = notification.type === 'COVERAGE';
  const isPayment = notification.type?.startsWith('PAYMENT');
  const paymentActionNeeded =
    (notification.type === 'PAYMENT_DUE' && notification.paymentStatus === 'DUE') ||
    (notification.type === 'PAYMENT_REVIEW' && notification.paymentStatus === 'PENDING');
  const coverageOutcome = isCoverageUpdate &&
    String(notification.title === 'Coverage request updated' ? notification.message : notification.title).match(/\b(accepted|declined|rejected|cancelled)\.?$/i)?.[1].toLowerCase();
  const isServiceUpdate = /service|subscription/i.test(`${notification.type ?? ''} ${notification.title ?? ''}`);
  const accepted = notification.type === 'REQUEST' && notification.title?.startsWith('Service Request Accepted');
  const declined = notification.type === 'REQUEST' && notification.title?.startsWith('Service Request Rejected');
  const [body, address] = accepted
    ? String(notification.message ?? '').split('\nAddress: ', 2)
    : [notification.message];
  const visitWindow = accepted && body.match(/\. Visit time: (\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\./);
  let title = notification.title;
  if (accepted) title = 'Service Accepted';
  if (declined) title = 'Service Declined';
  if (notification.title === 'Coverage request updated' && coverageOutcome) {
    const outcome = coverageOutcome === 'rejected' ? 'Declined' : coverageOutcome[0].toUpperCase() + coverageOutcome.slice(1);
    title = `Out of Station Request ${outcome}`;
  }
  const border = coverageOutcome === 'accepted' ? 'notification-layout-border' : isCoverageUpdate ? 'notification-layout-border-2' : 'notification-layout-border-3';
  const message = visitWindow ? body.slice(0, visitWindow.index + 1) : body;
  return (
    <motion.article {...motionProps} className={`${notificationCardClass} ${border}`}>
      <NotificationCardHeader
        icon={isPayment ? Banknote : isCoverageUpdate ? Luggage : isServiceUpdate ? Settings : Bell}
        label={isPayment ? 'Payment' : isCoverageUpdate ? 'Out of Station Update' : isServiceUpdate ? 'Service Update' : 'Notification'}
        accent={isCoverageUpdate ? 'notification-layout-notificationcardheader-iscoverageupdate' : undefined}
        time={time}
        unread={!Boolean(notification.isRead)}
        onDismiss={!paymentActionNeeded && onDismiss && (() => onDismiss(notification.notificationId))}
      />
      <h2 className="notification-layout-heading">{title}</h2>
      <p className="notification-layout-text">{message}</p>
      {(address || visitWindow) && (
        <div className="notification-layout-panel-3">
          {address && (
            <p className="notification-layout-text-2">
              <MapPin aria-hidden="true" className="notification-layout-size-mappin" />
              <span className="notification-layout-label-2">{address}</span>
            </p>
          )}
          {visitWindow && (
            <p className="notification-layout-text-3">
              <Clock aria-hidden="true" className="notification-layout-size-clock" />
              <span>{time12(visitWindow[1])} &ndash; {time12(visitWindow[2])}</span>
            </p>
          )}
        </div>
      )}
      {children}
    </motion.article>
  );
}
