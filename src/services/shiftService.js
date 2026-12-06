import { api } from './http';
import { pick, readProviderId, parseShiftDays } from '@/utils/apiHelpers';

/** GET /api/serviceprovider/user/{userId}  (the provider row that belongs to a user) */
export const getProviderByUserId = (userId) => api(`/api/serviceprovider/user/${userId}`);

/** All shifts of a provider as `{ id, label, from, to, days[] }`. */
export async function getProviderShifts(userId) {
  const provider = await getProviderByUserId(userId);
  const providerId = readProviderId(provider);
  if (!providerId) return [];
  const rows = await api(`/api/shift/provider/${providerId}`);
  return rows.map((row, index) => ({
    id: String(pick(row, 'shiftId', 'ShiftId', 'shift_id') ?? index),
    label: String(pick(row, 'label', 'Label', 'shiftLabel') ?? `Shift ${index + 1}`),
    from: String(pick(row, 'startTime', 'StartTime', 'start_time') ?? '06:00').slice(0, 5),
    to: String(pick(row, 'endTime', 'EndTime', 'end_time') ?? '07:00').slice(0, 5),
    days: parseShiftDays(pick(row, 'days', 'Days', 'day')),
  }));
}

/** POST /api/shift   shift: { label, from, to, days? }  (days like "Mon,Tue") */
export async function createShift(providerId, shift) {
  await api('/api/shift', {
    method: 'POST',
    params: {
      providerId,
      startTime: shift.from,
      endTime: shift.to,
      days: shift.days || 'Mon,Tue,Wed,Thu,Fri,Sat,Sun',
      label: shift.label,
    },
  });
}

/** PUT /api/shift/{id} */
export const updateShift = (shiftId, providerId, shift) =>
  api(`/api/shift/${shiftId}`, {
    method: 'PUT',
    params: { providerId, startTime: shift.from, endTime: shift.to, days: shift.days, label: shift.label },
  });

/** DELETE /api/shift/{id} */
export const deleteShift = (shiftId) => api(`/api/shift/${shiftId}`, { method: 'DELETE' });
