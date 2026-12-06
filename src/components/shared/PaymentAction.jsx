'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useAppState } from '@/context/AppState';
import { approveCyclePayment, submitCyclePayment } from '@/services/billingService';
import { notificationAcceptClass } from '@/components/shared/NotificationLayout';

export function PaymentAction({ paymentId, status, visitor = false, onUpdated }) {
  const { sessionUser } = useAppState();
  const [busy, setBusy] = useState(false);
  const [savedStatus, setSavedStatus] = useState(null);
  if (!paymentId || !status) return null;

  const currentStatus = savedStatus === 'PAID' || status === 'PAID' ? 'PAID' : savedStatus ?? status;
  const canAct = visitor ? currentStatus === 'PENDING' : currentStatus === 'DUE';
  const label = { DUE: 'Payment due', PENDING: 'Pending visitor approval', PAID: 'Payment cleared' }[currentStatus];

  const act = async () => {
    setBusy(true);
    try {
      const update = visitor ? approveCyclePayment : submitCyclePayment;
      const result = await update(paymentId, sessionUser?.billingToken);
      setSavedStatus(result.status);
      toast.success(visitor ? 'Payment cleared' : 'Payment reported. Waiting for visitor approval.');
      await onUpdated?.();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <span role="status" className={`text-sm font-medium ${currentStatus === 'PAID' ? 'text-green-700' : 'text-amber-800'}`}>{label}</span>
      {canAct && (
        <button type="button" onClick={act} disabled={busy} className={notificationAcceptClass}>
          {busy ? 'Saving…' : visitor ? 'Confirm payment received' : 'Clear payment'}
        </button>
      )}
    </div>
  );
}
