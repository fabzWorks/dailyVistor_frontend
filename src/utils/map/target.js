import { todayKey } from '@/context/AppState';
import { deliveryCoordinates } from '@/utils/map/geo';

/**
 * The resident's own out-of-station choice for a stop — only if it applies
 * today and actually changes the delivery (skip it, or hand it to a neighbour).
 */
export function getResidentDecision(oos, subscriptionId) {
  if (!oos.active || !oos.selectedDates.includes(todayKey())) return undefined;
  return oos.serviceDecisions.find((d) => d.subscriptionId === subscriptionId && (d.action === 'skip' || d.action === 'alternate'));
}

/**
 * Where should the visitor go for this stop? Normally the resident's home;
 * if the resident is out of station and chose a neighbour, the neighbour's house.
 */
export function buildNavigationTarget(job, residentId, oos, visitorName) {
  if (!job.coordinates) return null;
  const decision = getResidentDecision(oos, job.subscriptionId);
  const home = job.coordinates;
  const toNeighbour = decision?.action === 'alternate' && !!decision.neighbourName;

  if (toNeighbour && !decision?.neighbourCoordinates) return null;
  const neighbourCoords = decision?.neighbourCoordinates ?? home;

  return {
    jobId: job.id,
    subscriptionId: job.subscriptionId,
    residentId,
    residentName: job.residentName,
    serviceLabel: job.type ?? job.title,
    visitorName,
    destination: toNeighbour ? neighbourCoords : home,
    destinationLabel: toNeighbour ? `${decision.neighbourName} (neighbour)` : job.residentName,
    destinationAddress: toNeighbour ? (decision.neighbourAddress ?? job.address) : job.address,
    toNeighbour,
  };
}

/**
 * Navigation target for one REAL delivery (loaded from the backend: resident address + GPS saved at sign-up).
 * Returns null when the resident has no saved GPS position.
 */
export function deliveryToTarget(d, visitorName) {
  const destination = deliveryCoordinates(d);
  if (!destination) return null;
  return {
    jobId: String(d.subscriptionId),
    subscriptionId: String(d.subscriptionId),
    deliveryDate: String(d.attendanceDate ?? '').slice(0, 10),
    residentId: String(d.residentId ?? ''),
    residentName: d.residentName || 'Resident',
    serviceLabel: d.serviceName || 'Service',
    visitorName,
    destination,
    destinationLabel: d.residentName || 'Resident',
    destinationAddress: d.residentAddress || 'Address not added',
    toNeighbour: false,
    note: d.residentNote,
  };
}
