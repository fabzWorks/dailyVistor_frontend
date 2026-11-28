import { api } from './api';

export type ApiStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';
export interface ServiceRequestDto {
  requestId: number; residentId: number; providerId: number; serviceId: number;
  serviceName: string; residentName?: string; providerName?: string;
  startDate: string; selectedDays: string; fromTime: string; toTime: string;
  status: ApiStatus; createdAt?: string;
}
export interface SubscriptionDto {
  subscriptionId: number; requestId?: number; residentId: number; providerId: number;
  providerUserId?: number; providerName?: string; residentName?: string;
  serviceId: number; serviceName: string; productDetails: string; schedule: string;
  visitTime: string; visitEndTime: string; dailyRate: number; status: ApiStatus;
  visitStatus?: string; attendanceStatus?: string;
}
export interface NotificationDto {
  notificationId: number; userId: number; title: string; message: string;
  type: string; isRead: boolean | number; createdAt: string;
}
export interface AlternateDto {
  alternateId: number; userId: number; userRole: 'RESIDENT' | 'PROVIDER';
  name: string; phone: string; address?: string; locationNote?: string;
  alternateType: string; status: string;
}
export interface OutOfStationDto {
  oosId: number; userId: number; userRole: 'RESIDENT' | 'PROVIDER';
  startDate: string; endDate: string; action: 'PAUSE' | 'ALTERNATE';
  alternateId?: number; alternateName?: string; status: string;
}
export interface DeliveryDto {
  subscriptionId: number; residentId?: number; residentName?: string;
  providerName?: string;
  serviceName?: string; attendanceDate: string; status: string;
  visitStatus: string; quantity?: number; notes?: string;
  /** service window of that day, "07:00:00" */
  visitTime?: string; visitEndTime?: string;
  isSkipped?: number | boolean;
  /** instruction the resident wrote for the visitor (the visitor can only read it) */
  residentNote?: string | null;
  residentAddress?: string | null; residentLatitude?: number | null; residentLongitude?: number | null;
}

const qs = (values: Record<string, string | number | boolean | null | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(values).forEach(([k, v]) => { if (v !== undefined && v !== null) p.set(k, String(v)); });
  return p.toString();
};

// Service requests: resident creates; provider views and responds.
export interface RequestGroupPayload {
  days: string[]; from: string; to: string;
  items: { productName: string; quantity: number }[];
}
export const createServiceRequest = (payload: {
  residentId: number; providerId: number; serviceType: string; startDate: string;
  groups: RequestGroupPayload[]; notes?: string;
}) => api<{ requestId: number; status: string; message: string }>('/api/residents/service-request', {
  method: 'POST', body: JSON.stringify(payload),
});
export const getResidentRequests = (residentId: number) => api<ServiceRequestDto[]>(`/api/servicerequest/resident/${residentId}`);
export const getProviderRequests = (providerId: number) => api<ServiceRequestDto[]>(`/api/servicerequest/provider/${providerId}`);
export const acceptRequest = (requestId: number) => api<{ subscriptionId: number; message: string }>(`/api/servicerequest/${requestId}/accept`, { method: 'POST' });
export const rejectRequest = (requestId: number) => api<{ message: string }>(`/api/servicerequest/${requestId}/reject`, { method: 'POST' });

// Subscriptions are created by the backend when the provider accepts a request.
export const getResidentSubscriptions = (residentId: number) => api<SubscriptionDto[]>(`/api/subscriptions/resident/${residentId}`);
export const getProviderSubscriptions = (providerId: number) => api<SubscriptionDto[]>(`/api/subscriptions/provider/${providerId}`);
export const updateSubscriptionStatus = (id: number, status: 'ACTIVE' | 'PAUSED' | 'COMPLETED') =>
  api(`/api/subscriptions/${id}/status?${qs({ status })}`, { method: 'PUT' });

// Delivery tracking reuses the project's Attendance table and visit-status workflow.
export const getResidentDeliveries = (residentId: number, date?: string) =>
  api<DeliveryDto[]>(`/api/attendance/resident/${residentId}${date ? `?${qs({ date })}` : ''}`);
export const getProviderDeliveries = (providerId: number, date?: string) =>
  api<DeliveryDto[]>(`/api/attendance/today/${providerId}${date ? `?${qs({ date })}` : ''}`);
export const updateDeliveryStatus = (subscriptionId: number, visitStatus: 'ON_THE_WAY' | 'ARRIVED' | 'APPROVED' | 'COMPLETED' | 'DECLINED', visitDate?: string, notes?: string) =>
  api(`/api/attendance/visit?${qs({ subscriptionId, visitStatus, visitDate, notes })}`, { method: 'POST' });
// Visitor taps Navigate -> the trip starts (resident sees "on the way").
export const startTrip = (subscriptionId: number) =>
  api(`/api/attendance/trip/start?${qs({ subscriptionId })}`, { method: 'POST' });
// Visitor is about 10 minutes away -> the backend notifies the resident (only once per delivery per day).
export const reportNear = (subscriptionId: number, etaMinutes: number) =>
  api<{ sent: boolean; message: string }>(`/api/attendance/trip/near?${qs({ subscriptionId, etaMinutes })}`, { method: 'POST' });
// Resident writes / removes an instruction for the visitor.
export const saveResidentNote = (subscriptionId: number, note: string) =>
  api(`/api/attendance/note?${qs({ subscriptionId, note })}`, { method: 'PUT' });

// Notifications are persisted per user in MySQL.
export const getNotifications = (userId: number) => api<NotificationDto[]>(`/api/notifications/user/${userId}`);
export const markNotificationRead = (id: number, userId: number) =>
  api(`/api/notifications/${id}/read?${qs({ userId })}`, { method: 'PUT' });
export const dismissNotification = (id: number, userId: number) =>
  api(`/api/notifications/${id}?${qs({ userId })}`, { method: 'DELETE' });

// Out-of-station and alternate contact management.
export const getAlternates = (userId: number) => api<AlternateDto[]>(`/api/alternates/user/${userId}`);
export const addAlternate = (payload: {
  userId: number; userRole: 'RESIDENT' | 'PROVIDER'; name: string; phone: string;
  address?: string; locationNote?: string; alternateType?: string;
}) => api(`/api/alternates?${qs(payload)}`, { method: 'POST' });
export const removeAlternate = (id: number, userId: number) =>
  api(`/api/alternates/${id}?${qs({ userId })}`, { method: 'DELETE' });
export const getOutOfStationPeriods = (userId: number) => api<OutOfStationDto[]>(`/api/outofstation/user/${userId}`);
export const createOutOfStation = (payload: {
  userId: number; userRole: 'RESIDENT' | 'PROVIDER'; startDate: string; endDate: string;
  action: 'PAUSE' | 'ALTERNATE'; alternateId?: number;
}) => api<{ oosId: number; message: string }>(`/api/outofstation?${qs(payload)}`, { method: 'POST' });
export const cancelOutOfStation = (id: number, userId: number) =>
  api(`/api/outofstation/${id}?${qs({ userId })}`, { method: 'DELETE' });

// Nearby resident invitations: suggestions come from real saved GPS addresses, not demo cards.
export interface NearbyResidentDto { userId: number; name: string; phone: string; address?: string; distanceKm: number; invitationStatus?: 'PENDING'|'ACCEPTED'|'REJECTED'|null; }
export interface AlternateInvitationDto { invitationId: number; requesterId: number; inviteeId: number; status: 'PENDING'|'ACCEPTED'|'REJECTED'; requesterName: string; requesterPhone?: string; createdAt?: string; }
export const getNearbyResidents = (userId: number, radiusKm = 5) => api<NearbyResidentDto[]>(`/api/alternate-workflow/nearby/${userId}?radiusKm=${radiusKm}`);
export const sendAlternateInvitation = (requesterId: number, inviteeId: number) => api<{ invitationId: number; status: string }>('/api/alternate-workflow/invitations', { method: 'POST', body: JSON.stringify({ requesterId, inviteeId }) });
export const getAlternateInvitations = (userId: number) => api<AlternateInvitationDto[]>(`/api/alternate-workflow/invitations/${userId}`);
export const respondAlternateInvitation = (id: number, userId: number, status: 'ACCEPTED'|'REJECTED') => api(`/api/alternate-workflow/invitations/${id}/respond`, { method: 'PUT', body: JSON.stringify({ userId, status }) });
export interface OutOfStationDecisionDto { subscriptionId: number; serviceDate: string; action: 'SKIP'|'ALTERNATE'; alternateId?: number | null; notes?: string; }
export const saveOutOfStationDecisions = (oosId: number, userId: number, decisions: OutOfStationDecisionDto[]) => api(`/api/outofstation/${oosId}/decisions`, { method: 'PUT', body: JSON.stringify({ userId, decisions }) });
export const getOutOfStationDecisions = (oosId: number) => api<any[]>(`/api/outofstation/${oosId}/decisions`);

// Provider alternates: other REGISTERED providers inside my own service radius (same service first).
export interface NearbyProviderDto {
  userId: number; name: string; phone: string; address?: string; serviceName: string;
  sameService: number | boolean; rating?: number; distanceKm: number; radiusKm: number;
  invitationStatus?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | null;
}
export const getNearbyProviders = (userId: number) => api<NearbyProviderDto[]>(`/api/alternate-workflow/nearby-providers/${userId}`);

// Provider products & prices
export interface ProviderProductDto { productId: number; productName: string; unit: string; language?: string | null; offered: boolean | number; price?: number | null; }
export const getProviderProducts = (providerId: number) => api<ProviderProductDto[]>(`/api/serviceprovider/${providerId}/products`);
export const saveProviderProducts = (providerId: number, products: { productName: string; price: number }[]) =>
  api(`/api/serviceprovider/${providerId}/products`, { method: 'PUT', body: JSON.stringify({ products }) });