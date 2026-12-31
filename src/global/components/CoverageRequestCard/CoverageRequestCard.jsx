'use client';

import { useState } from 'react';
import { CalendarDays, Clock, Luggage, Send } from 'lucide-react';
import { toast } from 'sonner';
import { time12 } from '../../../lib/deliveryTime';
import {
  NotificationCardHeader,
  notificationAcceptClass,
  notificationCardClass,
  notificationDeclineClass,
} from '../NotificationLayout/NotificationLayout';
import './CoverageRequestCard.css';

const STATUS_STYLES = {
  PENDING: ['Pending', 'bg-amber-100 text-amber-800'],
  ACCEPTED: ['Accepted', 'bg-green-100 text-green-800'],
  REJECTED: ['Rejected', 'bg-red-100 text-red-800'],
  CANCELLED: ['Cancelled', 'bg-slate-100 text-slate-700'],
};

function describeProducts(service) {
  return service.items?.length
    ? service.items.map((item) => `${item.productName} × ${item.quantity}`).join(', ')
    : service.productDetails;
}

// Parent props come from ResidentNotifications (src/app/resident/notification/ResidentNotifications.jsx), MonthServices (src/global/components/MonthServices/MonthServices.jsx), VisitorNotifications (src/app/visitor/components/VisitorNotifications/VisitorNotifications.jsx).
export function CoverageRequestCard({ request, services = [request], userId, onAction, onDismiss, assigned = false, notificationTime }) {
  const [busy, setBusy] = useState(false);
  const sent = request.senderId === userId;
  const delivering = request.senderRole === 'PROVIDER';
  const [label, color] = assigned
    ? ['Assigned', 'bg-purple-100 text-purple-800']
    : STATUS_STYLES[request.status] ?? [request.status, 'bg-slate-100 text-slate-700'];
  const date = String(request.serviceDate).slice(0, 10);
  const productText = describeProducts(request);

  const update = async (status) => {
    setBusy(true);
    try {
      const decisionIds = services.map((service) => service.decisionId);
      await onAction(notificationTime === undefined ? request.decisionId : decisionIds, status);
      toast.success('Coverage request ' + status.toLowerCase());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update the coverage request');
    } finally {
      setBusy(false);
    }
  };

  if (notificationTime !== undefined) {
    const parsedDate = new Date(`${date}T00:00:00Z`);
    const formattedDate = Number.isNaN(parsedDate.getTime())
      ? ''
      : parsedDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    const canRespond = !sent && request.status === 'PENDING' && onAction;
    const waiting = sent && request.status === 'PENDING';
    const sentAt = sent && request.createdAt ? new Date(request.createdAt) : null;
    const sentDateTime = sentAt && !Number.isNaN(sentAt.getTime())
      ? `${sentAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, ${sentAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
      : '';

    return (
      <article className={`${notificationCardClass} coverage-request-card-card`}>
        {/* Child props go to NotificationCardHeader (src/global/components/NotificationLayout/NotificationLayout.jsx). */}
        <NotificationCardHeader
          icon={sent ? Send : Luggage}
          label={sent ? 'Out of Station Request Sent' : 'Out of Station Request'}
          time={notificationTime}
          accent="coverage-request-card-notificationcardheader"
          onDismiss={request.status === 'CANCELLED' ? onDismiss : undefined}
        />
        <h2 className="coverage-request-card-heading">
          {waiting ? `Waiting for ${request.recipientName}` : request.status === 'PENDING' ? 'New Out of Station Request' : `Out of Station Request ${label}`}
        </h2>
        <p className="coverage-request-card-text">{sent ? `To: ${request.recipientName}` : `From: ${request.senderName}`}</p>
        {formattedDate && (
          <p className="coverage-request-card-text-2">
            {/* Child props go to CalendarDays (lucide-react). */}
            <CalendarDays aria-hidden="true" className="coverage-request-card-size-calendardays" />
            {formattedDate}
          </p>
        )}
        {sentDateTime && (
          <p className="coverage-request-card-text-2">
            {/* Child props go to Clock (lucide-react). */}
            <Clock aria-hidden="true" className="coverage-request-card-size-clock" />
            <time dateTime={sentAt.toISOString()}>Sent: {sentDateTime}</time>
          </p>
        )}
        {!sent && (
          <p className="coverage-request-card-has-requested-you-to-manage-text">
            {request.senderName} has requested you to manage {services.length === 1 ? 'this service' : 'these services'}:
          </p>
        )}
        <ol className="coverage-request-card-ol">
          {services.map((service, index) => {
            const products = describeProducts(service);
            return (
              <li key={service.decisionId} className="coverage-request-card-item">
                <h3 className="coverage-request-card-heading-2">{index + 1}. {service.serviceName}</h3>
                {service.providerName && <p>Original Provider: {service.providerName}</p>}
                {!sent && delivering && (
                  <>
                    <p>Resident: {service.residentName}</p>
                    {service.residentAddress && <p>{service.residentAddress}</p>}
                    {products && <p>{products}</p>}
                    {service.quantity != null && <p>Delivery quantity: {service.quantity}</p>}
                  </>
                )}
                {!sent && service.visitTime && service.visitEndTime && (
                  <p className="coverage-request-card-text-3">
                    {/* Child props go to Clock (lucide-react). */}
                    <Clock aria-hidden="true" className="coverage-request-card-size-calendardays" />
                    <span>{time12(service.visitTime)} &ndash; {time12(service.visitEndTime)}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ol>
        <div className="coverage-request-card-row">
          <span>Status:</span>
          <span className={`coverage-request-card-label ${color} ${sent ? 'coverage-request-card-label-sent' : ''}`}>{label}</span>
        </div>
        {canRespond && (
          <div className={`coverage-request-card-grid ${sent ? 'coverage-request-card-panel-sent' : 'coverage-request-card-panel-not-sent'}`}>
            <button
              type="button"
              disabled={busy}
              onClick={() => update(sent ? 'CANCELLED' : 'REJECTED')}
              className={notificationDeclineClass}
            >
              {sent ? 'Cancel Request' : 'Decline'}
            </button>
            {!sent && (
              <button type="button" disabled={busy} onClick={() => update('ACCEPTED')} className={notificationAcceptClass}>
                Accept
              </button>
            )}
          </div>
        )}
      </article>
    );
  }

  return (
    <article className={`coverage-request-card-card-2 ${assigned ? 'coverage-request-card-card-assigned' : 'coverage-request-card-card-not-assigned'}`}>
      <div className="coverage-request-card-row-2">
        <div className="coverage-request-card-panel">
          <p className={`coverage-request-card-text-4 ${assigned ? 'coverage-request-card-text-assigned' : 'coverage-request-card-text-not-assigned'}`}>{request.serviceName}</p>
          <p className="coverage-request-card-text-5">
            {assigned ? 'Assigned by ' + request.senderName : sent ? 'Coverage request to ' + request.recipientName : 'Coverage request from ' + request.senderName}
          </p>
        </div>
        <span className={`coverage-request-card-label-2 ${color}`}>{label}</span>
      </div>
      <p className="coverage-request-card-text-6">{date} &middot; {time12(request.visitTime)} &ndash; {time12(request.visitEndTime)}</p>
      {delivering ? (
        <div className="coverage-request-card-panel-2">
          <p>Resident {request.residentName}</p>
          {request.residentAddress && <p>{request.residentAddress}</p>}
          {productText && <p>{productText}</p>}
          {request.quantity != null && <p>Delivery quantity {request.quantity}</p>}
        </div>
      ) : (
        <p className="coverage-request-card-service-provider-text">Service provider {request.providerName}</p>
      )}
      {!assigned && !sent && request.status === 'PENDING' && onAction && (
        <div className="coverage-request-card-row-3">
          {!sent && (
            <button type="button" disabled={busy} onClick={() => update('ACCEPTED')}
              className="coverage-request-card-button">Accept</button>
          )}
          <button type="button" disabled={busy} onClick={() => update(sent ? 'CANCELLED' : 'REJECTED')}
            className="coverage-request-card-button-2">
            {sent ? 'Cancel Request' : 'Reject'}
          </button>
        </div>
      )}
    </article>
  );
}
