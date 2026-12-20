const pakistanOffset = 5 * 60 * 60 * 1000;
export const PROJECT_TIME_ZONE = 'Etc/GMT-5';
let clockReading;
let ready = false;
let lastSaveAt = -Infinity;
const listeners = new Set();

export function projectTimeMs() {
  return clockReading
    ? clockReading.milliseconds + performance.now() - clockReading.receivedAt
    : Date.now();
}

export function projectNow() {
  const wallTime = new Date(projectTimeMs() + pakistanOffset);
  return new Date(
    wallTime.getUTCFullYear(), wallTime.getUTCMonth(), wallTime.getUTCDate(),
    wallTime.getUTCHours(), wallTime.getUTCMinutes(), wallTime.getUTCSeconds(), wallTime.getUTCMilliseconds(),
  );
}

export function projectDateKey() {
  return new Date(projectTimeMs() + pakistanOffset).toISOString().slice(0, 10);
}

export function projectClockInput(milliseconds = projectTimeMs()) {
  const value = new Date(milliseconds + pakistanOffset).toISOString();
  return { date: value.slice(0, 10), time: value.slice(11, 19) };
}

export function parseProjectTimestamp(value) {
  if (value instanceof Date) return value.getTime() || 0;
  if (typeof value === 'number') return value;
  const timestamp = String(value ?? '');
  const localTimestamp = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;
  return Date.parse(localTimestamp.test(timestamp)
    ? timestamp.replace(' ', 'T') + '+05:00'
    : timestamp) || 0;
}

export function subscribeToProjectClock(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyProjectClock() {
  for (const listener of listeners) listener();
}

export function updateProjectClock(reading, receivedAt, requestStartedAt = receivedAt) {
  if (requestStartedAt < lastSaveAt) return;
  const milliseconds = Date.parse(reading?.localTime);
  if (Number.isFinite(milliseconds)) {
    clockReading = { milliseconds, receivedAt, revision: reading.revision };
  }
  ready = true;
  notifyProjectClock();
}

export function applySavedProjectClock(reading) {
  lastSaveAt = performance.now();
  updateProjectClock(reading, lastSaveAt);
}

export const isProjectClockReady = () => ready;
export const projectClockSecond = () => clockReading ? Math.floor(projectTimeMs() / 1000) : null;
export const projectCalendarVersion = () => `${projectDateKey()}:${clockReading?.revision ?? ''}`;
