import { api } from './http';

/**
 * POST /api/residents/find-provider
 * payload: { residentId, serviceType, selectedDays, fromTime, toTime, groups }
 * Returns visitors who offer the requested products and have working time on each selected day.
 */
export const findProvider = (payload) => api('/api/residents/find-provider', { method: 'POST', data: payload });

/**
 * POST /api/residents/service-request
 * payload: { residentId, providerId, serviceType, startDate, groups: [{ days, from, to, items }], notes? }
 */
export const createServiceRequest = (payload) => api('/api/residents/service-request', { method: 'POST', data: payload });
