/**
 * The backend sends some rows with PascalCase keys (ProviderId), some in snake_case (provider_id) and some in
 * camelCase (providerId). pick() reads a value no matter which of them the backend used.
 */
export function pick(row, ...keys) {
  for (const key of keys) {
    if (row && row[key] !== undefined && row[key] !== null) return row[key];
  }
  return undefined;
}

/** The provider id out of a row returned by GET /api/serviceprovider/user/{userId} (0 when it is missing). */
export const readProviderId = (row) => Number(pick(row, 'providerId', 'ProviderId', 'provider_id', 'id')) || 0;

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Mon,Tue" / "Monday, Tuesday" / "Daily" -> ['Mon', 'Tue'] (always in week order). */
export function parseShiftDays(value) {
  const text = String(value ?? '').toLowerCase();
  if (!text.trim() || /daily|everyday|all/.test(text)) return [...WEEK];
  return WEEK.filter((day) => text.includes(day.toLowerCase()));
}
