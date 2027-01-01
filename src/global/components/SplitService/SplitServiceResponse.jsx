'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { notificationAcceptClass, notificationDeclineClass } from '../NotificationLayout/NotificationLayout';
import './SplitService.css';

export function SplitServiceResponse({ notification, split, onReply }) {
  const [busy, setBusy] = useState(false);
  if (!split) return null;

  const actionable = notification.title === 'Split Service Request' || notification.title === 'Approve Split Delivery';
  if (!actionable) return null;
  const showAddresses = notification.title === 'Approve Split Delivery';

  async function respond(accept) {
    setBusy(true);
    try {
      await onReply(split.splitServiceId, accept);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  }

  const label = {
    ASSIGNED: 'Assigned',
    SKIPPED: 'Delivery skipped',
    CANCELLED: 'Request closed',
    PROVIDER_PENDING: 'Waiting for visitor approval',
    NEIGHBOURS_PENDING: 'Waiting for neighbour approval',
  }[split.status];

  return (
    <div className="split-service-response">
      {showAddresses && split.neighbours.length > 0 && (
        <ul>
          {split.neighbours.map((item) => <li key={item.userId}>{item.name} · {item.address} · 50%</li>)}
        </ul>
      )}
      {split.canRespond ? (
        <div className="split-service-response-actions">
          <button type="button" disabled={busy} onClick={() => void respond(false)} className={notificationDeclineClass}>Reject</button>
          <button type="button" disabled={busy} onClick={() => void respond(true)} className={notificationAcceptClass}>Accept</button>
        </div>
      ) : <p role="status">{label}</p>}
    </div>
  );
}
