import type { Subscription, ScheduleGroupInfo } from '../data/mock';
import type { SubscriptionDto, AlternateDto, DeliveryDto } from './communityApi';
import type { VisitorAlternate, Neighbour } from '../data/mock';

const time12 = (value?: string) => {
  if (!value) return '07:00 AM';
  const [h, m = '00'] = value.slice(0, 5).split(':');
  const hour = Number(h);
  return `${String(hour % 12 || 12).padStart(2, '0')}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
};
export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** "Monday,Wed" / "Daily" / "Mon-Fri" -> ['Mon','Wed'] (always 3 letters, week order) */
export function expandDays(text: unknown): string[] {
  const s = String(text ?? '').toLowerCase().trim();
  if (!s) return [];
  if (/daily|every ?day/.test(s)) return [...WEEK_DAYS];
  if (/weekday/.test(s)) return WEEK_DAYS.slice(0, 5);
  if (/weekend/.test(s)) return WEEK_DAYS.slice(5);
  const range = s.match(/^([a-z]{3})[a-z]*\s*-\s*([a-z]{3})[a-z]*$/);
  if (range) {
    const a = WEEK_DAYS.findIndex(d => d.toLowerCase() === range[1]);
    const b = WEEK_DAYS.findIndex(d => d.toLowerCase() === range[2]);
    if (a >= 0 && b >= 0) { const out: string[] = []; for (let i = a; ; i = (i + 1) % 7) { out.push(WEEK_DAYS[i]); if (i === b) break; } return WEEK_DAYS.filter(d => out.includes(d)); }
  }
  return WEEK_DAYS.filter(d => s.includes(d.toLowerCase()));
}

export function parseGroups(json: unknown): ScheduleGroupInfo[] | undefined {
  if (!json || typeof json !== 'string') return undefined;
  try {
    const raw = JSON.parse(json);
    if (!Array.isArray(raw)) return undefined;
    return raw.map((g: any) => ({
      days: expandDays((g.days ?? []).join(',')),
      from: String(g.from ?? '').slice(0, 5), to: String(g.to ?? '').slice(0, 5),
      items: (g.items ?? []).map((i: any) => ({ productName: String(i.productName ?? ''), quantity: Number(i.quantity ?? 1) })),
    }));
  } catch { return undefined; }
}

export function subscriptionToUi(s: SubscriptionDto): Subscription {
  const status = String(s.status || 'ACTIVE').toUpperCase();
  const any = s as any;
  return {
    id: String(s.subscriptionId), residentId: String(s.residentId),
    residentName: s.residentName || 'Resident', residentAddress: any.residentAddress || '',
    productDetails: s.productDetails, residentContact: any.residentContact,
    providerContact: any.providerContact, providerAddress: any.providerAddress,
    groups: parseGroups(any.groupsJson),
    serviceType: s.serviceName || 'Service', startDate: String(any.startDate ?? '').slice(0, 10),
    schedule: s.schedule || 'Daily', status: status === 'PAUSED' ? 'Paused' : status === 'COMPLETED' ? 'Completed' : 'Active',
    monthlyRate: Number(s.dailyRate || 0), visitorId: String(s.providerId),
    visitorName: s.providerName || 'Service Provider', visitorRating: 0,
    visitTime: time12(s.visitTime), visitEndTime: time12(s.visitEndTime),
  };
}
export function alternateToResident(a: AlternateDto): Neighbour {
  return { id: String(a.alternateId), name: a.name, phone: a.phone, address: a.address || '', location: a.locationNote || '' };
}
export function alternateToProvider(a: AlternateDto): VisitorAlternate {
  return { id: String(a.alternateId), name: a.name, phone: a.phone, profession: a.alternateType || 'Alternate', relationship: a.locationNote || a.address || '' };
}
export function deliveryLabel(d: DeliveryDto): string {
  return `${d.serviceName || 'Service'} — ${d.visitStatus || d.status} (${String(d.attendanceDate).slice(0,10)})`;
}
