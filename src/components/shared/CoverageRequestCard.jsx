'use client';

import React, { useState } from 'react';
import { CalendarDays, Clock, Luggage, Send } from 'lucide-react';
import { toast } from 'sonner';
import { time12 } from '@/utils/deliveryTime';
import {
  NotificationCardHeader,
  notificationAcceptClass,
  notificationCardClass,
  notificationDeclineClass,
} from '@/components/shared/NotificationLayout';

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

export function CoverageRequestCard({ request, services = [request], userId, onAction, assigned = false, notificationTime }) {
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
    const canRespond = request.status === 'PENDING' && onAction;
    const waiting = sent && request.status === 'PENDING';
    const sentAt = sent && request.createdAt ? new Date(request.createdAt) : null;
    const sentDateTime = sentAt && !Number.isNaN(sentAt.getTime())
      ? `${sentAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, ${sentAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
      : '';

    return (
      <article className={`${notificationCardClass} border-l-violet-600`}>
        <NotificationCardHeader
          icon={sent ? Send : Luggage}
          label={sent ? 'Out of Station Request Sent' : 'Out of Station Request'}
          time={notificationTime}
          accent="text-violet-700"
        />
        <h2 className="text-lg leading-snug font-bold text-slate-900">
          {waiting ? `Waiting for ${request.recipientName}` : request.status === 'PENDING' ? 'New Out of Station Request' : `Out of Station Request ${label}`}
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">{sent ? `To: ${request.recipientName}` : `From: ${request.senderName}`}</p>
        {formattedDate && (
          <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
            <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-violet-600" />
            {formattedDate}
          </p>
        )}
        {sentDateTime && (
          <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
            <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-teal-600" />
            <time dateTime={sentAt.toISOString()}>Sent: {sentDateTime}</time>
          </p>
        )}
        {!sent && (
          <p className="mt-2 text-sm text-slate-600">
            {request.senderName} has requested you to manage {services.length === 1 ? 'this service' : 'these services'}:
          </p>
        )}
        <ol className="mt-3 space-y-2">
          {services.map((service, index) => {
            const products = describeProducts(service);
            return (
              <li key={service.decisionId} className="space-y-1 rounded-xl bg-violet-50 px-3 py-2.5 text-sm text-slate-600">
                <h3 className="font-semibold text-slate-900">{index + 1}. {service.serviceName}</h3>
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
                  <p className="flex items-center gap-2">
                    <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-violet-600" />
                    <span>{time12(service.visitTime)} &ndash; {time12(service.visitEndTime)}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex items-center gap-2 text-sm text-slate-600">
          <span>Status:</span>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${color} ${sent ? 'uppercase' : ''}`}>{label}</span>
        </div>
        {canRespond && (
          <div className={`mt-2 grid gap-2.5 ${sent ? 'grid-cols-1' : 'grid-cols-2'}`}>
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
    <article className={`rounded-2xl border bg-white p-4 ${assigned ? 'border-purple-200' : 'border-slate-100 shadow-sm'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-bold ${assigned ? 'text-purple-800' : 'text-slate-900'}`}>{request.serviceName}</p>
          <p className="mt-1 text-xs text-slate-500">
            {assigned ? 'Assigned by ' + request.senderName : sent ? 'Coverage request to ' + request.recipientName : 'Coverage request from ' + request.senderName}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{label}</span>
      </div>
      <p className="mt-2 text-sm text-slate-700">{date} &middot; {time12(request.visitTime)} &ndash; {time12(request.visitEndTime)}</p>
      {delivering ? (
        <div className="mt-1 space-y-0.5 text-sm text-slate-600">
          <p>Resident {request.residentName}</p>
          {request.residentAddress && <p>{request.residentAddress}</p>}
          {productText && <p>{productText}</p>}
          {request.quantity != null && <p>Delivery quantity {request.quantity}</p>}
        </div>
      ) : (
        <p className="mt-1 text-sm text-slate-600">Service provider {request.providerName}</p>
      )}
      {!assigned && request.status === 'PENDING' && onAction && (
        <div className="mt-3 flex flex-wrap gap-2">
          {!sent && (
            <button type="button" disabled={busy} onClick={() => update('ACCEPTED')}
              className="rounded-xl bg-green-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-60">Accept</button>
          )}
          <button type="button" disabled={busy} onClick={() => update(sent ? 'CANCELLED' : 'REJECTED')}
            className="rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-60">
            {sent ? 'Cancel Request' : 'Reject'}
          </button>
        </div>
      )}
    </article>
  );
}
