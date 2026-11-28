/** Profile calls: read the whole profile, save personal info + location, save a provider's shifts. */
import { api, createShift, parseShiftDays } from './api';

export interface ProfileAddress {
  addressId: number; latitude: number; longitude: number;
  country: string | null; province: string | null; city: string | null; area: string | null; addressLine: string | null;
}
export interface ProfileShift { shiftId: number; label: string | null; startTime: string; endTime: string; days: string }
export interface FullProfile {
  userId: number; name: string; email: string; gender: string | null; contactNo: string | null;
  role: 'RESIDENT' | 'PROVIDER';
  address: ProfileAddress | null;
  provider: { providerId: number; serviceId: number; serviceName: string; serviceRadiusKm: number; rating: number } | null;
  shifts: ProfileShift[];
  products?: { productId: number; productName: string; unit: string; offered: boolean; price: number | null }[];
}

/** GET /api/user/{id}/profile */
export const getFullProfile = (userId: number) => api<FullProfile>(`/api/user/${userId}/profile`);

export interface ProfileChanges {
  name: string; email: string; gender?: string; contactNo?: string;
  password?: string;                                  // only sent when the user typed a new one
  location?: { latitude: number; longitude: number; address: string; city: string; area: string; province: string; country: string };
  serviceRadiusKm?: number;                           // providers only
}

/** PUT /api/user/{id}/profile  (what is not sent stays as it was) */
export async function saveProfile(userId: number, c: ProfileChanges): Promise<void> {
  const params = new URLSearchParams({ userName: c.name.trim(), userEmail: c.email.trim() });
  if (c.gender) params.set('gender', c.gender);
  if (c.contactNo !== undefined) params.set('contactNo', c.contactNo.trim());
  if (c.password) params.set('userPassword', c.password);
  if (c.location) {
    params.set('latitude', String(c.location.latitude));
    params.set('longitude', String(c.location.longitude));
    params.set('addressLine', c.location.address);
    params.set('city', c.location.city);
    params.set('area', c.location.area);
    params.set('province', c.location.province);
    params.set('country', c.location.country);
  }
  if (c.serviceRadiusKm !== undefined) params.set('serviceRadiusKm', String(c.serviceRadiusKm));
  await api(`/api/user/${userId}/profile?${params.toString()}`, { method: 'PUT' });
}

export interface ShiftDraft { key: string; shiftId?: number; label: string; from: string; to: string; days: string[] }

export const shiftsToDrafts = (shifts: ProfileShift[]): ShiftDraft[] =>
  shifts.map(s => ({
    key: `shift-${s.shiftId}`, shiftId: s.shiftId, label: s.label ?? '',
    from: s.startTime.slice(0, 5), to: s.endTime.slice(0, 5), days: parseShiftDays(s.days),
  }));

/** Save the provider's shifts: update the old ones, add the new ones, delete the removed ones. */
export async function saveShifts(providerId: number, original: ProfileShift[], drafts: ShiftDraft[]): Promise<void> {
  for (const old of original) {
    if (!drafts.some(d => d.shiftId === old.shiftId)) {
      await api(`/api/shift/${old.shiftId}`, { method: 'DELETE' });
    }
  }
  for (const d of drafts) {
    const days = d.days.join(',');
    if (d.shiftId) {
      const params = new URLSearchParams({
        providerId: String(providerId), startTime: d.from, endTime: d.to, days, label: d.label.trim(),
      });
      await api(`/api/shift/${d.shiftId}?${params.toString()}`, { method: 'PUT' });
    } else {
      await createShift(providerId, { label: d.label.trim(), from: d.from, to: d.to, days });
    }
  }
}
