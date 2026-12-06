import { api } from './http';

/**
 * @typedef {Object} SessionUser
 * @property {number} userId
 * @property {string} name
 * @property {string} email
 * @property {'RESIDENT'|'PROVIDER'} role
 * @property {string} [token]
 * @property {number} [alertRadiusMeters]
 * @property {number} [providerId]
 */

/** Backend answer -> the user object the app keeps for the current tab. */
function normalizeSession(result) {
  return {
    userId: result.userId,
    name: result.name,
    email: result.email,
    role: result.role,
    token: result.token,
    billingToken: result.billingToken,
    alertRadiusMeters: result.alertRadiusMeters,
  };
}

/** POST /api/auth/login */
export async function login(email, password) {
  const result = await api('/api/auth/login', {
    method: 'POST',
    data: { email: email.trim(), password },
  });
  return normalizeSession(result);
}

/**
 * POST /api/auth/register
 * payload: { name, email, password, role, gender, contactNo, country, province, city, area, addressLine,
 *            latitude, longitude, serviceId, serviceRadiusKm }
 */
export async function register(payload) {
  const result = await api('/api/auth/register', {
    method: 'POST',
    data: {
      userName: payload.name,
      userEmail: payload.email.trim(),
      userPassword: payload.password,
      role: payload.role,
      gender: payload.gender,
      contactNo: payload.contactNo,
      country: payload.country,
      province: payload.province,
      city: payload.city,
      area: payload.area,
      addressLine: payload.addressLine,
      latitude: payload.latitude,
      longitude: payload.longitude,
      serviceId: payload.serviceId,
      serviceRadiusKm: payload.serviceRadiusKm,
    },
  });
  return normalizeSession(result);
}
