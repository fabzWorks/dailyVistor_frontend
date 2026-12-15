import { api } from './http';

/*
 * Every call to the "community" part of the backend (requests, subscriptions, deliveries, notifications,
 * alternates, out-of-station, nearby neighbours / providers, provider products).
 *
 * Data shapes (what the backend returns) in short:
 *   ServiceRequest  { requestId, residentId, providerId, serviceId, serviceName, residentName?, providerName?,
 *                     startDate, selectedDays, fromTime, toTime, status, createdAt? }
 *   Subscription    { subscriptionId, requestId?, residentId, providerId, providerUserId?, providerName?, residentName?,
 *                     serviceId, serviceName, productDetails, schedule, visitTime, visitEndTime, dailyRate, status,
 *                     visitStatus?, attendanceStatus? }
 *   Notification    { notificationId, userId, title, message, type, isRead, createdAt }
 *   Alternate       { alternateId, userId, userRole, name, phone, address?, locationNote?, alternateType, status }
 *   OutOfStation    { oosId, userId, userRole, startDate, endDate, action, alternateId?, alternateName?, status }
 *   Delivery        { subscriptionId, residentId?, residentName?, providerName?, serviceName?, attendanceDate, status,
 *                     visitStatus, quantity?, notes?, visitTime?, visitEndTime?, isSkipped?, residentNote?,
 *                     residentAddress?, residentLatitude?, residentLongitude? }
 *   status values:  'PENDING' | 'ACCEPTED' | 'REJECTED' | 'ACTIVE' | 'PAUSED' | 'COMPLETED'
 */

// ---------- Service requests: resident creates (see residentService), provider views and responds ----------
export const getResidentRequests = (residentId) => api(`/api/servicerequest/resident/${residentId}`);
export const getProviderRequests = (providerId) => api(`/api/servicerequest/provider/${providerId}`);
export const acceptRequest = (requestId) => api(`/api/servicerequest/${requestId}/accept`, { method: 'POST' });
export const rejectRequest = (requestId) => api(`/api/servicerequest/${requestId}/reject`, { method: 'POST' });

// ---------- Subscriptions (created by the backend when the provider accepts a request) ----------
export const getResidentSubscriptions = (residentId) => api(`/api/subscriptions/resident/${residentId}`);
export const getProviderSubscriptions = (providerId) => api(`/api/subscriptions/provider/${providerId}`);
/** status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' */
export const updateSubscriptionStatus = (id, status) => api(`/api/subscriptions/${id}/status`, { method: 'PUT', params: { status } });

// ---------- Delivery tracking (uses the Attendance table and the visit-status workflow) ----------
export const getResidentDeliveries = (residentId, date) => api(`/api/attendance/resident/${residentId}`, { params: { date } });
export const getProviderDeliveries = (providerId, date) => api(`/api/attendance/today/${providerId}`, { params: { date } });
/** visitStatus: 'ON_THE_WAY' | 'ARRIVED' | 'APPROVED' | 'COMPLETED' | 'DECLINED' */
export const updateDeliveryStatus = (subscriptionId, visitStatus, visitDate, notes) =>
  api('/api/attendance/visit', { method: 'POST', params: { subscriptionId, visitStatus, visitDate, notes } });
/** Visitor taps Navigate -> the trip starts (resident sees "on the way"). */
export const startTrip = (subscriptionId) => api('/api/attendance/trip/start', { method: 'POST', params: { subscriptionId } });
/** Visitor is about 10 minutes away -> the backend notifies the resident (only once per delivery per day). */
export const reportNear = (subscriptionId, etaMinutes) =>
  api('/api/attendance/trip/near', { method: 'POST', params: { subscriptionId, etaMinutes } });
/** Resident writes / removes an instruction for the visitor. */
export const saveResidentNote = (subscriptionId, note, date) =>
  api('/api/attendance/note', { method: 'PUT', params: { subscriptionId, note, date } });

// ---------- Notifications (saved per user in MySQL) ----------
export const getNotifications = (userId) => api(`/api/notifications/user/${userId}`);
export const markNotificationRead = (id, userId) => api(`/api/notifications/${id}/read`, { method: 'PUT', params: { userId } });
export const dismissNotification = (id, userId) => api(`/api/notifications/${id}`, { method: 'DELETE', params: { userId } });

// ---------- Alternates and out-of-station ----------
export const getAlternates = (userId) => api(`/api/alternates/user/${userId}`);
/** payload: { userId, userRole, name, phone, address?, locationNote?, alternateType? } */
export const addAlternate = (payload) => api('/api/alternates', { method: 'POST', params: payload });
export const removeAlternate = (id, userId) => api(`/api/alternates/${id}`, { method: 'DELETE', params: { userId } });
export const getOutOfStationPeriods = (userId) => api(`/api/outofstation/user/${userId}`);
/** payload: { userId, userRole, startDate, endDate, action: 'PAUSE' | 'ALTERNATE', alternateId? } */
export const createOutOfStation = (payload) => api('/api/outofstation', { method: 'POST', params: payload });
export const cancelOutOfStation = (id, userId) => api(`/api/outofstation/${id}`, { method: 'DELETE', params: { userId } });
/** decisions: [{ subscriptionId, serviceDate, action: 'SKIP' | 'ALTERNATE', alternateId?, notes? }] */
export const saveOutOfStationDecisions = (oosId, userId, decisions) =>
  api(`/api/outofstation/${oosId}/decisions`, { method: 'PUT', data: { userId, decisions } });
export const getCoverageRequests = (userId) => api(`/api/outofstation/coverage/${userId}`);
export const updateCoverageRequest = (decisionId, userId, status) =>
  api(`/api/outofstation/coverage/${decisionId}`, { method: 'PUT', data: { userId, status } });
export const updateCoverageBatch = (decisionIds, userId, status) =>
  api('/api/outofstation/coverage/batch', { method: 'PUT', data: { userId, status, decisionIds } });

export const getOutOfStationDecisions = (oosId) => api(`/api/outofstation/${oosId}/decisions`);

// ---------- Nearby residents (invitations) - suggestions come from real saved GPS addresses ----------
export const getNearbyResidents = (userId, radiusKm = 5) => api(`/api/alternate-workflow/nearby/${userId}`, { params: { radiusKm } });
export const sendAlternateInvitation = (requesterId, inviteeId, radiusKm) =>
  api('/api/alternate-workflow/invitations', { method: 'POST', data: { requesterId, inviteeId, radiusKm } });
export const getAlternateInvitations = (userId) => api(`/api/alternate-workflow/invitations/${userId}`);
export const cancelAlternateInvitation = (id, userId) =>
  api(`/api/alternate-workflow/invitations/${id}/cancel`, { method: 'PUT', params: { userId } });
// ---------- Nearby neighbours from ResidentNeighboursController ----------
export const getNearbyNeighbours = (residentId, radiusMeters = 500) =>
  api(`/api/residents/${residentId}/neighbours`, {
    params: { radiusMeters }
  });
/** status: 'ACCEPTED' | 'REJECTED' */
export const respondAlternateInvitation = (id, userId, status) =>
  api(`/api/alternate-workflow/invitations/${id}/respond`, { method: 'PUT', data: { userId, status } });

// ---------- Provider alternates: other REGISTERED providers inside my own service radius (same service first) ----------
export const getNearbyProviders = (userId, radiusKm) => api(`/api/alternate-workflow/nearby-providers/${userId}`, { params: { radiusKm } });

// ---------- Provider products & prices ----------
export const getProviderProducts = (providerId) => api(`/api/serviceprovider/${providerId}/products`);
/** products: [{ productName, price }] */
export const saveProviderProducts = (providerId, products) =>
  api(`/api/serviceprovider/${providerId}/products`, { method: 'PUT', data: { products } });
