'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import './SentInvitationCard.css';

// Parent props come from ResidentNotifications (src/app/resident/notification/ResidentNotifications.jsx), VisitorNotifications (src/app/visitor/components/VisitorNotifications/VisitorNotifications.jsx).
export function SentInvitationCard({ invitation, label, onCancel }) {
  const [cancelling, setCancelling] = useState(false);

  const cancel = async () => {
    setCancelling(true);
    try {
      await onCancel(invitation.invitationId);
      toast.success('Request cancelled');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not cancel request');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <article className="sent-invitation-card-card">
      <div className="sent-invitation-card-row">
        <div>
          <p className="sent-invitation-card-request-sent-text">{label} request sent</p>
          <p className="sent-invitation-card-to-text">To {invitation.inviteeName}</p>
        </div>
        <span className="sent-invitation-card-pending-label">Pending</span>
      </div>
      <button type="button" disabled={cancelling} onClick={cancel}
        className="sent-invitation-card-button">
        {cancelling ? 'Cancelling…' : 'Cancel Request'}
      </button>
    </article>
  );
}
