'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

import axios from '../../../lib/axios';
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger } from '../drawer/drawer';
import './SubscriptionPayments.css';

const amount = (value) => Number(value).toLocaleString('en-PK', { style: 'currency', currency: 'PKR' });
const buttonClass = 'subscription-payments-button';
const cancellationDate = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Karachi',
});

// Parent props come from ServiceDetailScreen (src/app/resident/home/ResidentHomeDeliveries.jsx), ResidentRecordDetail (src/app/visitor/components/ResidentRecordDetail/ResidentRecordDetail.jsx).
export function SubscriptionPayments({ subscriptionId, visitor = false, providerUserId, onUpdated }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [coworkers, setCoworkers] = useState(null);
  const [coworkerError, setCoworkerError] = useState('');
  const [replacementProviderId, setReplacementProviderId] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [summary, subscription] = await Promise.all([
        axios.get(`/payments/subscription/${subscriptionId}/unpaid`),
        axios.get(`/subscriptions/${subscriptionId}`),
      ]);
      setData({
        ...summary,
        subscriptionStatus: subscription.status,
        cancellationEffectiveAt: subscription.cancellationEffectiveAt,
      });
      setError(null);
    } catch (failure) {
      setError(failure.message);
    }
  }, [subscriptionId]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function update(operation) {
    setBusy(true);
    try {
      const result = await operation();
      setConfirming(false);
      toast.success(result.message);
      await refresh();
      await onUpdated?.();
    } catch (failure) {
      toast.error(failure.message);
    } finally {
      setBusy(false);
    }
  }

  const ended = ['CANCELLED', 'COMPLETED'].includes(data?.subscriptionStatus);
  const cancellationScheduled = Boolean(data?.cancellationEffectiveAt);
  const awaitingSettlement = cancellationScheduled && data.subscriptionStatus === 'PAUSED';
  const canScheduleCancellation = visitor && providerUserId && data?.subscriptionStatus === 'ACTIVE' && !cancellationScheduled;
  const pending = data?.paymentRequestStatus === 'PAID_PENDING_CONFIRMATION';
  const requested = data?.paymentRequestStatus === 'REQUESTED';
  const balance = Number(data?.unpaidAmount ?? 0);

  async function openCancellation(open) {
    setConfirming(open);
    if (!open) return;

    setCoworkers(null);
    setCoworkerError('');
    setReplacementProviderId('');
    try {
      const options = await axios.get(`/subscriptions/${subscriptionId}/provider-cancellation/coworkers`, {
        params: { providerUserId },
      });
      setCoworkers(options);
    } catch (failure) {
      setCoworkerError(failure.message);
    }
  }

  return (
    <section className="subscription-payments-section">
      <h3 className="subscription-payments-payments-heading">Payments</h3>
      {error ? <p role="alert" className="subscription-payments-text">{error}</p> : !data ? (
        <p className="subscription-payments-loading-payments-text">Loading payments…</p>
      ) : (
        <div className="subscription-payments-panel">
          <p className="subscription-payments-outstanding-balance-text">Outstanding balance <strong>{amount(balance)}</strong></p>
          {cancellationScheduled && (
            <p role="status" className="subscription-payments-text-2">
              {awaitingSettlement
                ? 'Service has ended. Cancellation will be completed once payment is settled.'
                : `Service will end on ${cancellationDate.format(new Date(`${data.cancellationEffectiveAt}+05:00`))} (Pakistan time).`}
            </p>
          )}
          {pending && <p role="status" className="subscription-payments-text-2">Waiting for the visitor to confirm receipt.</p>}
          {requested && <p role="status" className="subscription-payments-text-2">Payment requested for {amount(data.paymentRequestedAmount)}.</p>}
          <div className="subscription-payments-row">
            {visitor && pending && (
              <>
                <button type="button" className={buttonClass} disabled={busy} onClick={() => update(() => axios.post('/payments/provider-confirm', {
                  subscriptionId,
                  action: 'CONFIRM'
                }))}>
                  Confirm payment received
                </button>
                <button type="button" className={buttonClass} disabled={busy} onClick={() => update(() => axios.post('/payments/provider-confirm', {
                  subscriptionId,
                  action: 'REJECT'
                }))}>
                  Payment not received
                </button>
              </>
            )}
            {visitor && balance > 0 && !pending && !requested && !ended && (
              <button type="button" className={buttonClass} disabled={busy} onClick={() => update(() => axios.post('/payments/request', {
                subscriptionId,
                amount: balance
              }))}>
                Request payment
              </button>
            )}
            {!visitor && requested && (
              <button type="button" className={buttonClass} disabled={busy} onClick={() => update(() => axios.post('/payments/resident-pay', {
                subscriptionId
              }))}>
                Report payment
              </button>
            )}
          </div>
          {canScheduleCancellation && (
            <Drawer open={confirming} dismissible={!busy} onOpenChange={openCancellation}>
              <DrawerTrigger asChild>
                <button type="button" className={buttonClass} disabled={busy}>Cancel subscription</button>
              </DrawerTrigger>
              <DrawerContent>
                <DrawerHeader>
                  <DrawerTitle>Cancel subscription?</DrawerTitle>
                  <DrawerDescription>
                    This service will be cancelled after three days. The resident will be notified now and receive your recommendation when visits end.
                  </DrawerDescription>
                  {coworkerError ? (
                    <p role="alert" className="subscription-payments-text">{coworkerError}</p>
                  ) : coworkers == null ? (
                    <p role="status">Loading coworkers…</p>
                  ) : coworkers.length ? (
                    <label className="subscription-payments-coworker">
                      Recommend a coworker to the resident (optional)
                      <select value={replacementProviderId} disabled={busy} onChange={(event) => setReplacementProviderId(event.target.value)}>
                        <option value="">Continue without a recommendation</option>
                        {coworkers.map((coworker) => (
                          <option key={coworker.providerId} value={coworker.providerId}>{coworker.providerName}</option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <p>No coworker with a provider account offers this service.</p>
                  )}
                </DrawerHeader>
                <DrawerFooter>
                  <button type="button" className={buttonClass}
                    disabled={busy}
                    onClick={() => update(() => axios.post(`/subscriptions/${subscriptionId}/provider-cancellation`, {
                      providerUserId,
                      replacementProviderId: replacementProviderId ? Number(replacementProviderId) : null,
                    }))}>
                    {busy ? 'Scheduling…' : 'Confirm cancellation'}
                  </button>
                  <button type="button" className={buttonClass} disabled={busy} onClick={() => setConfirming(false)}>Keep subscription</button>
                </DrawerFooter>
              </DrawerContent>
            </Drawer>
          )}
          {!visitor && !ended && !awaitingSettlement && (confirming ? (
            <div className="subscription-payments-row">
              <button type="button" className={buttonClass} disabled={busy} onClick={() => update(() => axios.post(`/subscriptions/${subscriptionId}/cancel`))}>
                Confirm cancellation
              </button>
              <button type="button" className={buttonClass} disabled={busy} onClick={() => setConfirming(false)}>Keep subscription</button>
            </div>
          ) : (
            <button type="button" className={buttonClass} disabled={busy || balance > 0 || pending} onClick={() => setConfirming(true)}>
              Cancel subscription
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
