import React from 'react';
import { ArrowLeft, Banknote, Bell, Clock, Luggage, MapPin, Settings, X } from 'lucide-react';
import { motion } from 'motion/react';
import { time12 } from '@/utils/deliveryTime';

export const notificationCardClass = 'rounded-2xl border border-l-4 border-slate-200 bg-white p-4 shadow-[0_2px_5px_#0f172a1a] sm:p-5';
export const notificationDeclineClass = 'min-h-10 rounded-full border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-60';
export const notificationAcceptClass = 'min-h-10 rounded-full bg-[#3959d1] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#304bb5] disabled:opacity-60';

export function notificationTimeAgo(time) {
  if (!time || !Number.isFinite(time)) return '';
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function NotificationLayout({ onBack, count, children }) {
  return (
    <section className="flex h-full min-h-0 flex-col bg-[#f5f6fa]" aria-label="Notifications">
      <header className="mx-auto flex w-full max-w-2xl shrink-0 items-center gap-2 px-3 py-3 sm:px-5 sm:py-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-800 hover:bg-slate-200/60"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <h1 className="text-xl font-bold text-slate-900">Notifications</h1>
        {count > 0 && (
          <span className="ml-auto rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800">{count} new</span>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl space-y-3 px-4 pt-2 pb-8 sm:px-6">{children}</div>
      </div>
    </section>
  );
}

export function NotificationCardHeader({ icon: Icon, label, time, onDismiss, accent = 'text-blue-700', unread }) {
  return (
    <div className="mb-3 flex min-h-6 items-center justify-between gap-2">
      <div className={`flex min-w-0 items-center gap-2 text-sm font-semibold ${accent}`}>
        <Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
        <span>{label}</span>
        {unread && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-label="Unread" />}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {Boolean(time) && <span className="text-xs text-slate-500">{notificationTimeAgo(time)}</span>}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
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
  const border = coverageOutcome === 'accepted' ? 'border-l-green-600' : isCoverageUpdate ? 'border-l-violet-600' : 'border-l-blue-600';
  const message = visitWindow ? body.slice(0, visitWindow.index + 1) : body;
  return (
    <motion.article {...motionProps} className={`${notificationCardClass} ${border}`}>
      <NotificationCardHeader
        icon={isPayment ? Banknote : isCoverageUpdate ? Luggage : isServiceUpdate ? Settings : Bell}
        label={isPayment ? 'Payment' : isCoverageUpdate ? 'Out of Station Update' : isServiceUpdate ? 'Service Update' : 'Notification'}
        accent={isCoverageUpdate ? 'text-violet-700' : undefined}
        time={time}
        unread={!Boolean(notification.isRead)}
        onDismiss={!paymentActionNeeded && onDismiss && (() => onDismiss(notification.notificationId))}
      />
      <h2 className="text-lg leading-snug font-bold break-words text-slate-900">{title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed break-words whitespace-pre-line text-slate-600">{message}</p>
      {(address || visitWindow) && (
        <div className="mt-3 space-y-1.5 text-sm text-slate-600">
          {address && (
            <p className="flex items-start gap-2">
              <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span className="min-w-0 break-words">{address}</span>
            </p>
          )}
          {visitWindow && (
            <p className="flex items-center gap-2">
              <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-teal-600" />
              <span>{time12(visitWindow[1])} &ndash; {time12(visitWindow[2])}</span>
            </p>
          )}
        </div>
      )}
      {children}
    </motion.article>
  );
}
