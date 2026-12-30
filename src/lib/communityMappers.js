import { time12 } from './deliveryTime';

export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function expandDays(text) {
  const s = String(text ?? '')
    .toLowerCase()
    .trim();
  if (!s) return [];
  if (/daily|every ?day/.test(s)) return [...WEEK_DAYS];
  if (/weekday/.test(s)) return WEEK_DAYS.slice(0, 5);
  if (/weekend/.test(s)) return WEEK_DAYS.slice(5);
  const range = s.match(/^([a-z]{3})[a-z]*\s*-\s*([a-z]{3})[a-z]*$/);
  if (range) {
    const a = WEEK_DAYS.findIndex((d) => d.toLowerCase() === range[1]);
    const b = WEEK_DAYS.findIndex((d) => d.toLowerCase() === range[2]);
    if (a >= 0 && b >= 0) {
      const out = [];
      for (let i = a; ; i = (i + 1) % 7) {
        out.push(WEEK_DAYS[i]);
        if (i === b) break;
      }
      return WEEK_DAYS.filter((d) => out.includes(d));
    }
  }
  return WEEK_DAYS.filter((d) => s.includes(d.toLowerCase()));
}

export function parseGroups(json) {
  if (!json || typeof json !== 'string') return undefined;
  try {
    const raw = JSON.parse(json);
    if (!Array.isArray(raw)) return undefined;
    return raw.map((g) => ({
      days: expandDays((g.days ?? []).join(',')),
      from: String(g.from ?? '').slice(0, 5),
      to: String(g.to ?? '').slice(0, 5),
      items: (g.items ?? []).map((i) => ({ productName: String(i.productName ?? ''), quantity: Number(i.quantity ?? 1) })),
    }));
  } catch {
    return undefined;
  }
}

export function subscriptionToUi(s) {
  const status = String(s.status || 'ACTIVE').toUpperCase();
  const any = s;
  return {
    id: String(s.subscriptionId),
    residentId: String(s.residentId),
    residentName: s.residentName || 'Resident',
    residentAddress: any.residentAddress || '',
    productDetails: s.productDetails,
    residentContact: any.residentContact,
    providerContact: any.providerContact,
    providerAddress: any.providerAddress,
    groups: parseGroups(any.groupsJson),
    serviceType: s.serviceName || 'Service',
    startDate: String(any.startDate ?? '').slice(0, 10),
    schedule: s.schedule || 'Daily',
    status: status === 'PAUSED' ? 'Paused' : ['COMPLETED', 'CANCELLED'].includes(status) ? 'Completed' : 'Active',
    cancellationRequestedAt: s.cancellationRequestedAt,
    monthlyRate: Number(s.dailyRate || 0),
    billingCycle: String(s.billingCycle ?? s.BillingCycle ?? 'MONTHLY').toUpperCase(),
    visitorId: String(s.providerId),
    visitorName: s.providerName || 'Service Provider',
    visitTime: time12(s.visitTime || '07:00'),
    visitEndTime: time12(s.visitEndTime || '07:00'),
  };
}
export function alternateToResident(a) {
  return { id: String(a.alternateId), linkedUserId: a.linkedUserId, name: a.name, phone: a.phone, address: a.address || '', location: a.locationNote || '' };
}
export function alternateToProvider(a) {
  return {
    id: String(a.alternateId),
    name: a.name,
    phone: a.phone,
    profession: a.serviceName || a.locationNote || 'Coworker',
    linkedUserId: a.linkedUserId,
    relationship: a.locationNote || a.address || '',
    address: a.address || '',
    latitude: a.latitude,
    longitude: a.longitude,
  };
}
export function deliveryLabel(d) {
  return `${d.serviceName || 'Service'} — ${d.visitStatus || d.status} (${String(d.attendanceDate).slice(0, 10)})`;
}

export function formatAddress(profile) {
  const a = profile?.address;
  if (!a) return '';
  const parts = [a.addressLine, a.area, a.city].map((p) => (p ?? '').trim()).filter(Boolean);
  return parts.filter((p, i) => parts.indexOf(p) === i).join(', ');
}

export function deliveryRows(rows) {
  return rows.map(row => ({
    ...row,
    visitStatus: row.visitStatus === 'NAVIGATING' ? 'ON_THE_WAY' : row.visitStatus,
    residentNote: row.instructions
  }));
}
