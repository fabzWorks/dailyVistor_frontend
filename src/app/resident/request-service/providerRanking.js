export const providerRankingOptions = [
  { key: 'quality', label: 'Quality', value: (visitor) => visitor.qualityRating },
  { key: 'quantity', label: 'Quantity', value: (visitor) => visitor.quantityRating },
  { key: 'rating', label: 'Average rating', value: (visitor) => visitor.ratingCount > 0 ? visitor.rating : null },
  { key: 'price', label: 'Lowest price', value: (visitor) => visitor.estimatedMonthly, ascending: true },
  { key: 'distance', label: 'Nearest first', value: (visitor) => visitor.distanceKm, ascending: true },
];

export function rankProviders(visitors, selected) {
  const priorities = providerRankingOptions.filter((option) => selected.includes(option.key));
  if (!priorities.length) return visitors;

  // Equal points per priority. Equal values tie, and missing values earn no points.
  const criteria = priorities.map(({ value, ascending }) => {
    const values = [...new Set(visitors.map(value).filter(Number.isFinite))];
    values.sort((a, b) => ascending ? a - b : b - a);
    const points = new Map(values.map((score, index) => [score, (values.length - index) / values.length]));
    return (visitor) => points.get(value(visitor)) ?? 0;
  });

  return visitors
    .map((visitor) => ({ visitor, score: criteria.reduce((total, points) => total + points(visitor), 0) }))
    .sort((a, b) => Number(Boolean(b.visitor.featured)) - Number(Boolean(a.visitor.featured)) || b.score - a.score)
    .map(({ visitor }) => visitor);
}

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' });

export function firstMonthDeliveries(groups, startDate) {
  const day = new Date(`${startDate}T00:00:00Z`);
  if (!Number.isFinite(day.getTime())) return null;

  const daysRemaining = new Map();
  const startMonth = day.getUTCMonth();
  while (day.getUTCMonth() === startMonth) {
    const name = weekday.format(day);
    daysRemaining.set(name, (daysRemaining.get(name) ?? 0) + 1);
    day.setUTCDate(day.getUTCDate() + 1);
  }

  return groups.map((group) => ({
    ...group,
    deliveries: group.days.reduce((total, name) => total + (daysRemaining.get(name) ?? 0), 0),
  }));
}
