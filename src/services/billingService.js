import { api } from './http';

/** GET attendance rows of ONE subscription for ONE month (month is 1-12 here). */
export const getSubscriptionAttendance = (subscriptionId, year, month) =>
  api(`/api/attendance/subscription/${subscriptionId}`, { params: { year, month } });

export const getSubscriptionAttendanceCalendar = (subscriptionId, year, month) =>
  api(`/api/attendance/subscription/${subscriptionId}/calendar`, { params: { year, month } });

/** GET the bill of ONE subscription for a month, billingMonth like "2026-11". */
export const getSubscriptionPayment = (subscriptionId, billingMonth) =>
  api(`/api/payments/subscription/${subscriptionId}`, { params: { billingMonth } });

function billingRequest(path, token, method = 'GET') {
  if (!token) return Promise.reject(new Error('Sign in again with your account password to manage payments.'));
  return api(`/api/payments/${path}`, { method, headers: { Authorization: `Bearer ${token}` } });
}

export const getPaymentCycles = (subscriptionId, token) =>
  billingRequest(`cycles/subscription/${subscriptionId}`, token);

export const submitCyclePayment = (paymentId, token) =>
  billingRequest(`cycles/${paymentId}/submit`, token, 'POST');

export const approveCyclePayment = (paymentId, token) =>
  billingRequest(`cycles/${paymentId}/approve`, token, 'POST');

export const cancelSubscription = (subscriptionId, token) =>
  billingRequest(`subscription/${subscriptionId}/cancel`, token, 'POST');
