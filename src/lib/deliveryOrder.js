import { deliveryPhase, minutesOf } from './deliveryTime';
import { deliveryCoordinates, haversineM } from './geo';

export function deliveryDistanceM(delivery, position) {
  const destination = deliveryCoordinates(delivery);
  return position && destination ? haversineM(position, destination) : null;
}

export function orderTodayDeliveries(deliveries, position, now) {
  return deliveries.map((delivery) => ({
    delivery,
    phase: deliveryPhase(delivery, now),
    distanceM: deliveryDistanceM(delivery, position),
  })).sort((a, b) =>
    (a.distanceM ?? Number.MAX_VALUE) - (b.distanceM ?? Number.MAX_VALUE) ||
    minutesOf(a.delivery.visitTime) - minutesOf(b.delivery.visitTime),
  );
}
