export const serviceDayDate = (change) => String(change.serviceDate).slice(0, 10);

export function acceptedChangesOn(changes, date) {
  const bySubscription = new Map();
  for (const change of changes) {
    if (serviceDayDate(change) !== date || change.status !== 'ACCEPTED') continue;
    const key = String(change.subscriptionId);
    if (!bySubscription.has(key) || bySubscription.get(key).changeId < change.changeId) {
      bySubscription.set(key, change);
    }
  }
  return bySubscription;
}

export const serviceDayGroup = (change) => ({
  from: change.visitFrom,
  to: change.visitTo,
  items: change.items,
});
