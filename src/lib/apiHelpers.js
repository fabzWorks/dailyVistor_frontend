export function pick(row, ...keys) {
  for (const key of keys) {
    if (row && row[key] !== undefined && row[key] !== null) return row[key];
  }
  return undefined;
}

export const readProviderId = (row) => Number(pick(row, 'providerId', 'ProviderId', 'provider_id', 'id')) || 0;

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function parseShiftDays(value) {
  const text = String(value ?? '').toLowerCase();
  if (!text.trim() || /daily|everyday|all/.test(text)) return [...WEEK];
  return WEEK.filter((day) => text.includes(day.toLowerCase()));
}

export const toUiStatus = (raw) => {
  const s = String(raw ?? '')
    .toUpperCase()
    .replace(/[\s_-]/g, '');
  if (s === 'PRESENT' || s === 'COMPLETED') return 'Present';
  if (s === 'LATE') return 'Late';
  if (s === 'OUTOFSTATION') return 'OutOfStation';
  if (s === 'ABSENT' || s === 'DELAYED') return 'Absent';
  return 'Pending';
};

export function productPriceChanges(catalog, prices, products) {
  const currentPrices = new Map(prices.map(({ productId, price }) => [productId, price]));
  const requestedPrices = new Map(products.map(({ productName, price }) => [productName.toLowerCase(), price]));
  const names = new Set(catalog.map(({ productName }) => productName.toLowerCase()));
  if ([...requestedPrices.keys()].some((name) => !names.has(name))) {
    throw new Error('One of the chosen products is missing from the backend catalog.');
  }

  const changes = [];
  for (const { productId, productName } of catalog) {
    const price = requestedPrices.get(productName.toLowerCase());
    if (price === undefined ? currentPrices.has(productId) : price !== (currentPrices.get(productId) ?? null)) {
      changes.push({ productId, price });
    }
  }
  return changes;
}

export function monthlyAttendance(rows, subscriptionId) {
  return (rows || []).map((record) => ({
    date: String(pick(record, 'attendanceDate', 'AttendanceDate') ?? '').slice(0, 10),
    status: toUiStatus(pick(record, 'status', 'Status')),
    subscriptionId: String(subscriptionId),
  }));
}

export function monthlyPayment(payment) {
  if (!payment) return null;
  return {
    presentDays: Number(pick(payment, 'presentDays', 'PresentDays') ?? 0),
    dailyRate: Number(pick(payment, 'dailyRate', 'DailyRate') ?? 0),
    totalAmount: Number(pick(payment, 'totalAmount', 'TotalAmount') ?? 0),
    status: String(pick(payment, 'status', 'Status') ?? 'PENDING'),
  };
}
