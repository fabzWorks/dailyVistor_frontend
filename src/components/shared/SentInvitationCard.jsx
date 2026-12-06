'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';

const STATUSES = {
  PENDING: { label: 'Pending', color: 'bg-amber-100 text-amber-800' },
  ACCEPTED: { label: 'Accepted', color: 'bg-green-100 text-green-800' },
  REJECTED: { label: 'Rejected', color: 'bg-red-100 text-red-800' },
  CANCELLED: { label: 'Cancelled', color: 'bg-slate-100 text-slate-700' },
};

export function SentInvitationCard({ invitation, label, onCancel }) {
  const [cancelling, setCancelling] = useState(false);
  const status = STATUSES[invitation.status];
  if (!status) return null;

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
    <article className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-slate-900">{label} request sent</p>
          <p className="mt-1 text-sm text-slate-600">To {invitation.inviteeName}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${status.color}`}>{status.label}</span>
      </div>
      {invitation.status === 'PENDING' && (
        <button type="button" disabled={cancelling} onClick={cancel}
          className="mt-3 rounded-xl border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-60">
          {cancelling ? 'Cancellingâ€¦' : 'Cancel Request'}
        </button>
      )}
    </article>
  );
}
