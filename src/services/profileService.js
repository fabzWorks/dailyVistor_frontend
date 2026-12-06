/** Profile calls: read the whole profile, save personal info + location, save a provider's shifts. */
import { api } from './http';
import { createShift, updateShift, deleteShift } from './shiftService';
import { parseShiftDays } from '@/utils/apiHelpers';

/**
 * FullProfile = {
 *   userId, name, email, gender, contactNo, role,
 *   address:  { addressId, latitude, longitude, country, province, city, area, addressLine } | null,
 *   provider: { providerId, serviceId, serviceName, serviceRadiusKm } | null,
 *   shifts:   [{ shiftId, label, startTime, endTime, days }],
 *   products?: [{ productId, productName, unit, offered, price }]
 * }
 */

/** GET /api/user/{id}/profile */
export const getFullProfile = (userId) => api(`/api/user/${userId}/profile`);

/**
 * PUT /api/user/{id}/profile  (what is not sent stays as it was)
 * changes: { name, email, gender?, contactNo?, password?, serviceRadiusKm?,
 *            location?: { latitude, longitude, address, city, area, province, country } }
 */
export async function saveProfile(userId, c) {
  const params = { userName: c.name.trim(), userEmail: c.email.trim() };
  if (c.gender) params.gender = c.gender;
  if (c.contactNo !== undefined) params.contactNo = c.contactNo.trim();
  if (c.password) params.userPassword = c.password;
  if (c.location) {
    params.latitude = c.location.latitude;
    params.longitude = c.location.longitude;
    params.addressLine = c.location.address;
    params.city = c.location.city;
    params.area = c.location.area;
    params.province = c.location.province;
    params.country = c.location.country;
  }
  if (c.serviceRadiusKm !== undefined) params.serviceRadiusKm = c.serviceRadiusKm;
  await api(`/api/user/${userId}/profile`, { method: 'PUT', params });
}

/** ProfileShift (from the backend) -> editable draft { key, shiftId?, label, from, to, days[] } */
export const shiftsToDrafts = (shifts) =>
  shifts.map((s) => ({
    key: `shift-${s.shiftId}`,
    shiftId: s.shiftId,
    label: s.label ?? '',
    from: s.startTime.slice(0, 5),
    to: s.endTime.slice(0, 5),
    days: parseShiftDays(s.days),
  }));

/** Save the provider's shifts: update the old ones, add the new ones, delete the removed ones. */
export async function saveShifts(providerId, original, drafts) {
  for (const old of original) {
    if (!drafts.some((d) => d.shiftId === old.shiftId)) {
      await deleteShift(old.shiftId);
    }
  }
  for (const d of drafts) {
    const days = d.days.join(',');
    if (d.shiftId) {
      await updateShift(d.shiftId, providerId, { from: d.from, to: d.to, days, label: d.label.trim() });
    } else {
      await createShift(providerId, { label: d.label.trim(), from: d.from, to: d.to, days });
    }
  }
}
