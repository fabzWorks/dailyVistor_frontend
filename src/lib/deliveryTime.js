import { projectNow, parseProjectTimestamp } from './projectClock';

const secondsOf = (value) => {
  if (value === '1.00:00:00') return 24 * 3600;
  const match = String(value ?? '').trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(AM|PM)?$/i);
  if (!match) return null;
  const [, hours, minutes, seconds = '0', period] = match;
  const hour = period ? (Number(hours) % 12) + (period.toUpperCase() === 'PM' ? 12 : 0) : Number(hours);
  return hour * 3600 + Number(minutes) * 60 + Number(seconds);
};

const endSecondsOf = (value) => {
  const seconds = secondsOf(value);
  return seconds === 0 ? 24 * 3600 : seconds;
};

export const minutesOf = (value) => Math.floor(secondsOf(value) / 60);

export const time12 = (value) => {
  const total = minutesOf(value);
  const h = Math.floor(total / 60) % 24,
    m = total % 60;
  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

export const deliveryDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const currentSeconds = (date) => date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();

export function millisecondsUntilDeliveryWindowChanges(deliveries, now = projectNow()) {
  const today = deliveryDateKey(now);
  const current = currentSeconds(now);
  let next = 24 * 3600;
  for (const delivery of deliveries) {
    if (delivery.attendanceDate && String(delivery.attendanceDate).slice(0, 10) !== today) continue;
    const windows = [{ from: delivery.visitTime, to: delivery.visitEndTime }, ...(delivery.navigationWindows ?? [])];
    for (const { from, to } of windows) {
      const start = secondsOf(from);
      const end = endSecondsOf(to);
      if (start !== null && start > current) next = Math.min(next, start);
      if (end !== null && end > current) next = Math.min(next, end);
    }
  }
  return (next - current) * 1000 - now.getMilliseconds();
}

export function isDeliveryNavigationOpen(delivery, now = projectNow()) {
  const date = String(delivery.attendanceDate ?? '').slice(0, 10);
  if (date && date !== deliveryDateKey(now)) return false;

  const current = currentSeconds(now);
  const windows = delivery.navigationWindows ?? [{ from: delivery.visitTime, to: delivery.visitEndTime }];
  return windows.some(({ from, to }) => {
    const start = secondsOf(from);
    const end = endSecondsOf(to);
    return start !== null && end !== null && start <= current && current < end;
  });
}

export function deliveryPhase(d, now = projectNow()) {
  if (Boolean(d.isSkipped)) return 'skipped';
  const visit = String(d.visitStatus || '').toUpperCase();
  if (['COMPLETED', 'APPROVED', 'LATE', 'APPROVED_LATE'].includes(visit)) return 'completed';
  if (visit === 'DECLINED') return 'declined';
  const today = deliveryDateKey(now);
  const date = String(d.attendanceDate ?? '').slice(0, 10) || today;
  if (date < today) return 'delayed';
  if (date > today) return 'upcoming';
  if (visit === 'ARRIVED') return 'arrived';
  const start = secondsOf(d.visitTime);
  const bookedEnd = endSecondsOf(d.visitEndTime);
  let lastWorkingEnd = null;
  for (const window of d.navigationWindows ?? []) {
    const from = secondsOf(window.from);
    const to = endSecondsOf(window.to);
    if (from !== null && to !== null && to > from) {
      lastWorkingEnd = Math.max(lastWorkingEnd ?? 0, to);
    }
  }
  const end = lastWorkingEnd === null ? bookedEnd ?? start : Math.min(lastWorkingEnd, bookedEnd ?? lastWorkingEnd);
  const current = currentSeconds(now);
  if (end !== null && current >= end) return 'delayed';
  if (start === null || current < start) return 'upcoming';

  if (visit === 'ON_THE_WAY') return 'on_the_way';
  return 'started';
}

const RESIDENT_DELIVERY_PRIORITY = { arrived: 0, on_the_way: 1, started: 2, delayed: 3 };

export function compareResidentDeliveryProgress(a, b) {
  const aPhase = a.phase?.toLowerCase();
  const bPhase = b.phase?.toLowerCase();
  const priority = (RESIDENT_DELIVERY_PRIORITY[aPhase] ?? 4) - (RESIDENT_DELIVERY_PRIORITY[bPhase] ?? 4);
  if (priority || aPhase !== 'arrived') return priority;

  const aArrival = parseProjectTimestamp(a.arrivedAt);
  const bArrival = parseProjectTimestamp(b.arrivedAt);
  return (aArrival || Number.MAX_SAFE_INTEGER) -
    (bArrival || Number.MAX_SAFE_INTEGER);
}

export const PHASE_LABEL = {
  upcoming: 'Upcoming',
  delayed: 'Delayed',
  started: 'Time started',
  on_the_way: 'On the way',
  arrived: 'Arrived',
  completed: 'Completed',
  declined: 'Declined',
  skipped: 'Paused',
};
