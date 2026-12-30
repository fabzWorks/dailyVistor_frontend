'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

import axios from '../../../lib/axios';
import './SubscriptionPayments.css';

const amount = (value) => Number(value).toLocaleString('en-PK', { style: 'currency', currency: 'PKR' });
const buttonClass = 'subscription-payments-button';

export function SubscriptionPayments({ subscriptionId, visitor = false, onUpdated }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [summary, subscription, history] = await Promise.all([
        axios.get(`/payments/subscription/${subscriptionId}/unpaid`),
        axios.get(`/subscriptions/${subscriptionId}`),
        axios.get(`/payments/subscription/${subscriptionId}/history`),
      ]);
      setData({
        unpaidAmount: Number(summary.unpaidAmount ?? summary.UnpaidAmount ?? 0),
        unpaidDays: Number(summary.unpaidDays ?? summary.UnpaidDays ?? 0),
        currentPeriodAmount: Number(summary.currentPeriodAmount ?? summary.CurrentPeriodAmount ?? 0),
        billingCycle: String(subscription.billingCycle ?? subscription.BillingCycle ?? summary.billingCycle ?? summary.BillingCycle ?? 'MONTHLY').toUpperCase(),
        periodStart: summary.periodStart ?? summary.PeriodStart ?? '',
        periodEnd: summary.periodEnd ?? summary.PeriodEnd ?? '',
        paymentRequestStatus: summary.paymentRequestStatus ?? summary.PaymentRequestStatus ?? 'NONE',
        paymentRequestedAmount: Number(summary.paymentRequestedAmount ?? summary.PaymentRequestedAmount ?? 0),
        subscriptionStatus: subscription.status ?? subscription.Status ?? 'ACTIVE',
        history: Array.isArray(history) ? history : [],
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
  const pending = data?.paymentRequestStatus === 'PAID_PENDING_CONFIRMATION';
  const requested = data?.paymentRequestStatus === 'REQUESTED';
  const balance = Number(data?.unpaidAmount ?? 0);

  return (
    <section className="subscription-payments-section">
      <h3 className="subscription-payments-payments-heading">Payments</h3>
      {error ? <p role="alert" className="subscription-payments-text">{error}</p> : !data ? (
        <p className="subscription-payments-loading-payments-text">Loading payments…</p>
      ) : (
        <div className="subscription-payments-panel">
          <p className="subscription-payments-text">Billing cycle: <strong>{data.billingCycle === 'WEEKLY' ? 'Weekly' : 'Monthly'}</strong>{data.periodStart && data.periodEnd ? ` · ${String(data.periodStart).slice(0, 10)} to ${String(data.periodEnd).slice(0, 10)}` : ''} · this period {amount(data.currentPeriodAmount)}</p>
          <p className="subscription-payments-outstanding-balance-text">Outstanding balance <strong>{amount(balance)}</strong></p>
          {data.history.length > 0 && (
            <div className="subscription-payments-text">
              <strong>Payment history</strong>
              {data.history.map((payment) => {
                const key = payment.paymentId ?? payment.PaymentId;
                const period = payment.billingPeriod ?? payment.BillingPeriod ?? '';
                const paidAmount = Number(payment.totalAmount ?? payment.TotalAmount ?? 0);
                const status = String(payment.status ?? payment.Status ?? 'PENDING').toUpperCase();
                return <p key={key}>Rs. {paidAmount.toLocaleString('en-PK', { minimumFractionDigits: 2 })} · {period} · {status}</p>;
              })}
            </div>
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
          {!visitor && !ended && (confirming ? (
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
