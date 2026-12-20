import { projectDateKey } from './projectClock';
import { deliveryCoordinates } from './geo';

export function getResidentDecision(oos, subscriptionId) {
  if (!oos.active || !oos.selectedDates.includes(projectDateKey())) return undefined;
  return oos.serviceDecisions.find((d) => d.subscriptionId === subscriptionId && (d.action === 'skip' || d.action === 'alternate'));
}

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

export function deliveryToTarget(d, visitorName) {
  const destination = deliveryCoordinates(d);
  if (!destination) return null;
  return {
    jobId: String(d.subscriptionId),
    subscriptionId: String(d.subscriptionId),
    deliveryDate: String(d.attendanceDate ?? '').slice(0, 10) || projectDateKey(),
    residentId: String(d.residentId ?? ''),
    residentName: d.residentName || 'Resident',
    serviceLabel: d.serviceName || 'Service',
    visitorName,
    destination,
    destinationLabel: d.residentName || 'Resident',
    destinationAddress: d.residentAddress || 'Address not added',
    toNeighbour: Boolean(d.isNeighbourDelivery),
    note: d.residentNote,
  };
}
