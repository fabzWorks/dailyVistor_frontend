import type { DeliveryDto } from '../../lib/communityApi';
import type { Job } from '../../data/mock';
import type { OutOfStationState, ServiceDecision } from '../resident/ResidentSchedule';
import type { NavigationTarget } from './NavigationView';
import { todayKey } from '../providers/AppState';

/**
 * The resident's own out-of-station choice for a stop — only if it applies
 * today and actually changes the delivery (skip it, or hand it to a neighbour).
 */
export function getResidentDecision(
  oos: OutOfStationState,
  subscriptionId: string
): ServiceDecision | undefined {
  if (!oos.active || !oos.selectedDates.includes(todayKey())) return undefined;
  return oos.serviceDecisions.find(
    d => d.subscriptionId === subscriptionId && (d.action === 'skip' || d.action === 'alternate')
  );
}

/**
 * Where should the visitor go for this stop? Normally the resident's home;
 * if the resident is out of station and chose a neighbour, the neighbour's house.
 */
export function buildNavigationTarget(
  job: Job,
  residentId: string,
  oos: OutOfStationState,
  visitorName: string
): NavigationTarget | null {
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
    destinationLabel: toNeighbour ? `${decision!.neighbourName} (neighbour)` : job.residentName,
    destinationAddress: toNeighbour ? decision!.neighbourAddress ?? job.address : job.address,
    toNeighbour,
  };
}

/**
 * Navigation target for one REAL delivery (loaded from the backend: resident address + GPS saved at sign-up).
 * Returns null when the resident has no saved GPS position.
 */
export function deliveryToTarget(d: DeliveryDto, visitorName: string): NavigationTarget | null {
  const lat = Number(d.residentLatitude);
  const lng = Number(d.residentLongitude);
  if (d.residentLatitude == null || d.residentLongitude == null || !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  return {
    jobId: String(d.subscriptionId),
    subscriptionId: String(d.subscriptionId),
    residentId: String(d.residentId ?? ''),
    residentName: d.residentName || 'Resident',
    serviceLabel: d.serviceName || 'Service',
    visitorName,
    destination: { lat, lng },
    destinationLabel: d.residentName || 'Resident',
    destinationAddress: d.residentAddress || 'Address not added',
    toNeighbour: false,
    note: d.residentNote,
  };
}
