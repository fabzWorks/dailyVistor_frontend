import type { DeliveryDto } from './communityApi';

export type DeliveryPhase = 'upcoming' | 'started' | 'on_the_way' | 'arrived' | 'completed' | 'declined' | 'skipped';

/** "07:30:00" -> minutes since midnight (450) */
export const minutesOf = (value?: string | null): number => {
  const [h, m] = String(value ?? '').slice(0, 5).split(':');
  return (Number(h) || 0) * 60 + (Number(m) || 0);
};

/** "07:30:00" -> "07:30 AM" */
export const time12 = (value?: string | null): string => {
  const total = minutesOf(value);
  const h = Math.floor(total / 60), m = total % 60;
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

/**
 * Where is today's delivery right now? The service time itself decides "upcoming" -> "started";
 * after that the status written by the backend (ON_THE_WAY / ARRIVED / COMPLETED ...) takes over.
 */
export function deliveryPhase(d: DeliveryDto, now = new Date()): DeliveryPhase {
  if (Boolean(d.isSkipped)) return 'skipped';
  const visit = String(d.visitStatus || '').toUpperCase();
  if (visit === 'COMPLETED' || visit === 'APPROVED') return 'completed';
  if (visit === 'DECLINED') return 'declined';
  if (visit === 'ARRIVED') return 'arrived';
  if (visit === 'ON_THE_WAY') return 'on_the_way';
  return now.getHours() * 60 + now.getMinutes() >= minutesOf(d.visitTime) ? 'started' : 'upcoming';
}

export const PHASE_LABEL: Record<DeliveryPhase, string> = {
  upcoming: 'Upcoming', started: 'Time started', on_the_way: 'On the way', arrived: 'Arrived',
  completed: 'Completed', declined: 'Declined', skipped: 'Paused',
};
