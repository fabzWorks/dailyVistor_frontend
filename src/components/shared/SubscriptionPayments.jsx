'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAppState } from '@/context/AppState';
import { cancelSubscription, getPaymentCycles } from '@/services/billingService';
import { PaymentAction } from '@/components/shared/PaymentAction';

const formatDate = (value) => new Date(`${String(value).slice(0, 10)}T00:00:00`)
  .toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' });

export function SubscriptionPayments({ subscriptionId, visitor = false, onUpdated }) {
  const { sessionUser } = useAppState();
  const token = sessionUser?.billingToken;
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setData(await getPaymentCycles(subscriptionId, token));
      setError(null);
    } catch (error) {
      setError(error.message);
    }
  }, [subscriptionId, token]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const afterUpdate = async () => {
    await refresh();
    await onUpdated?.();
  };

  const cancel = async () => {
    setBusy(true);
    try {
      const result = await cancelSubscription(subscriptionId, token);
      setConfirming(false);
      toast.success(result.status === 'CANCELLED' ? 'Subscription cancelled' : 'Cancellation is pending payment approval');
      await afterUpdate();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(false);
    }
  };

  const ended = data?.subscriptionStatus === 'COMPLETED';
  const pendingCancellation = data?.cancellationRequestedAt && !ended;

  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <h3 className="font-bold text-slate-900">Payments</h3>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-rose-700">{error}</p>
      ) : !data ? (
        <p className="mt-2 text-sm text-slate-500">Loading payments…</p>
      ) : data.cycles.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">No bills issued yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {data.cycles.map((cycle) => (
            <li key={cycle.paymentCycleId} className="rounded-xl border border-slate-200 p-3">
              <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold text-slate-900">
                <span>{cycle.isFinal ? 'Final bill' : 'Monthly bill'}</span>
                <span>Rs. {Number(cycle.totalAmount).toLocaleString('en-PK')}</span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {formatDate(cycle.periodStart)} – {formatDate(cycle.lastServiceDate)} · {cycle.presentDays} service days
              </p>
              {!cycle.isFinal && <p className="text-sm text-slate-600">Due {formatDate(cycle.dueDate)}</p>}
              <PaymentAction paymentId={cycle.paymentCycleId} status={cycle.status} visitor={visitor} onUpdated={afterUpdate} />
            </li>
          ))}
        </ul>
      )}

      {data && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          {ended ? (
            <p className="text-sm font-semibold text-slate-700">{data.cancellationRequestedAt ? 'Subscription cancelled' : 'Subscription ended'}</p>
          ) : pendingCancellation ? (
            <p className="text-sm text-amber-800">Cancellation pending. Deliveries are paused until all payments are approved.</p>
          ) : !visitor && (
            confirming ? (
              <div className="space-y-2">
                <p className="text-sm text-slate-700">Deliveries will pause while any outstanding charges are cleared.</p>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={cancel} disabled={busy} className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {busy ? 'Checking payment…' : 'Confirm cancellation request'}
                  </button>
                  <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="px-2 text-sm font-semibold text-slate-600">Keep subscription</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">
                Cancel subscription
              </button>
            )
          )}
        </div>
      )}
    </section>
  );
}
