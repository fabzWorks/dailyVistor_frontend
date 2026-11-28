/** Central client for the ASP.NET Core backend. */
// Uses NEXT_PUBLIC_API_URL when set; otherwise the same host the page was opened on (works for localhost AND a LAN address / phone).
/** Central client for the ASP.NET Core backend. */
/** Central client for the ASP.NET Core backend. */
const LAN_IP_URL = 'http://192.168.0.102:5298';
const LOCALHOST_URL = 'http://localhost:5298';

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  LAN_IP_URL ||
  LOCALHOST_URL
).replace(/\/$/, '');

export interface SessionUser {
  userId: number;
  name: string;
  email: string;
  role: 'RESIDENT' | 'PROVIDER';
  token?: string;
  alertRadiusMeters?: number;
  providerId?: number;
}

export interface AuthResponse {
  message: string;
  token: string;
  userId: number;
  name: string;
  email: string;
  role: 'RESIDENT' | 'PROVIDER';
  alertRadiusMeters?: number;
  user?: Record<string, unknown>;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${API_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const options: RequestInit = {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  };
  const isRead = !init.method || init.method.toUpperCase() === 'GET';
  let response: Response | null = null;
  // A GET is tried twice (the backend may just be restarting); writes are sent once so nothing is saved twice.
  for (let attempt = 0; attempt < (isRead ? 2 : 1) && !response; attempt++) {
    try { response = await fetch(url, options); }
    catch { if (isRead && attempt === 0) await new Promise(r => setTimeout(r, 700)); }
  }
  if (!response) {
    throw new Error(`Backend se connection nahi ho saka (${API_URL}). Backend window mein "Now listening on: http://0.0.0.0:5298" dikhna chahiye aur ${API_URL}/api/health kholne par {"status":"ok"} aana chahiye. Agar nahi: start-backend.bat chalayein aur MySQL ON karein.`);
  }

  const text = await response.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) {
    const firstValidationError = data?.errors ? (Object.values(data.errors).flat()[0] as string | undefined) : undefined;
    throw new Error(data?.message || firstValidationError || data?.title || `Request failed (${response.status})`);
  }
  return data as T;
}

export async function login(email: string, password: string): Promise<SessionUser> {
  const result = await api<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), password }),
  });
  return normalizeSession(result);
}

export async function register(payload: {
  name: string; email: string; password: string; role: 'RESIDENT' | 'PROVIDER';
  gender?: string; contactNo?: string; country?: string; province?: string;
  city?: string; area?: string; addressLine?: string; latitude?: number; longitude?: number;
  serviceId?: number; serviceRadiusKm?: number;
}): Promise<SessionUser> {
  const result = await api<AuthResponse>('/api/auth/register', {
    method: 'POST', body: JSON.stringify({
      userName: payload.name, userEmail: payload.email.trim(),
      userPassword: payload.password, role: payload.role,
      gender: payload.gender, contactNo: payload.contactNo,
      country: payload.country, province: payload.province, city: payload.city,
      area: payload.area, addressLine: payload.addressLine,
      latitude: payload.latitude, longitude: payload.longitude,
      serviceId: payload.serviceId, serviceRadiusKm: payload.serviceRadiusKm,
    }),
  });
  return normalizeSession(result);
}


/**
 * The backend sends some rows with PascalCase keys (ProviderId), some in snake_case (provider_id) and some in
 * camelCase (providerId). pick() reads a value no matter which of them the backend used.
 */
export function pick<T = any>(row: any, ...keys: string[]): T | undefined {
  for (const key of keys) {
    if (row && row[key] !== undefined && row[key] !== null) return row[key] as T;
  }
  return undefined;
}

/** The provider id out of a row returned by GET /api/serviceprovider/user/{userId} (0 when it is missing). */
export const readProviderId = (row: any): number =>
  Number(pick(row, 'providerId', 'ProviderId', 'provider_id', 'id')) || 0;

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Mon,Tue" / "Monday, Tuesday" / "Daily" -> ['Mon', 'Tue'] (always in week order). */
export function parseShiftDays(value: unknown): string[] {
  const text = String(value ?? '').toLowerCase();
  if (!text.trim() || /daily|everyday|all/.test(text)) return [...WEEK];
  return WEEK.filter(day => text.includes(day.toLowerCase()));
}

export async function getProviderShifts(userId: number): Promise<Array<{ id: string; label: string; from: string; to: string; days: string[] }>> {
  const provider = await api<any>(`/api/serviceprovider/user/${userId}`);
  const providerId = readProviderId(provider);
  if (!providerId) return [];
  const rows = await api<any[]>(`/api/shift/provider/${providerId}`);
  return rows.map((row, index) => ({
    id: String(pick(row, 'shiftId', 'ShiftId', 'shift_id') ?? index),
    label: String(pick(row, 'label', 'Label', 'shiftLabel') ?? `Shift ${index + 1}`),
    from: String(pick(row, 'startTime', 'StartTime', 'start_time') ?? '06:00').slice(0, 5),
    to: String(pick(row, 'endTime', 'EndTime', 'end_time') ?? '07:00').slice(0, 5),
    days: parseShiftDays(pick(row, 'days', 'Days', 'day')),
  }));
}

function normalizeSession(result: AuthResponse): SessionUser {
  return {
    userId: result.userId,
    name: result.name,
    email: result.email,
    role: result.role,
    token: result.token,
    alertRadiusMeters: result.alertRadiusMeters,
  };
}

export async function createShift(
  providerId: number, shift: { label: string; from: string; to: string; days?: string }
): Promise<void> {
  const params = new URLSearchParams({
    providerId: String(providerId),
    startTime: shift.from,
    endTime: shift.to,
    days: shift.days || 'Mon,Tue,Wed,Thu,Fri,Sat,Sun',
    label: shift.label,
  });
  await api(`/api/shift?${params.toString()}`, { method: 'POST' });
}
