import { useState } from 'react';
import { toast } from 'sonner';
import { time12 } from '../../../lib/deliveryTime';
import { notificationAcceptClass, notificationDeclineClass } from '@/global/components';
import './ServiceDayResponse.css';

// Parent props come from VisitorNotifications (src/app/visitor/notification/VisitorNotifications.jsx).
export function ServiceDayResponse({ change, onReply }) {
  const [busy, setBusy] = useState(false);
  if (!change) return null;

  const respond = async (accept) => {
    if (busy) return;
    setBusy(true);
    try {
      await onReply(change.changeId, accept);
      toast.success(accept ? 'Change added to the schedule' : 'Request rejected');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="service-day-response-panel">
      <p className="service-day-response-text">{time12(change.visitFrom)} – {time12(change.visitTo)}</p>
      <ul className="service-day-response-list">
        {Boolean(change.isSkipped) && <li>Skip delivery</li>}
        {change.notes && <li>{change.notes}</li>}
        {change.items.map((item) => <li key={item.productId}>{item.productName} · {item.quantity} {item.unit}</li>)}
      </ul>
      {change.status === 'PENDING' && onReply ? (
        <div className="service-day-response-grid">
          <button type="button" disabled={busy} onClick={() => void respond(false)} className={notificationDeclineClass}>Reject</button>
          <button type="button" disabled={busy} onClick={() => void respond(true)} className={notificationAcceptClass}>Accept</button>
        </div>
      ) : (
        <p className="service-day-response-text-2">{change.status === 'ACCEPTED' ? 'Accepted' : change.status === 'REJECTED' ? 'Rejected' : 'Pending'}</p>
      )}
    </div>
  );
}

