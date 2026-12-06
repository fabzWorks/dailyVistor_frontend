import { deliveryPhase, minutesOf } from '@/utils/deliveryTime';
import { deliveryCoordinates, haversineM } from '@/utils/map/geo';

const PRIORITY = { started: 0, on_the_way: 0, arrived: 1, upcoming: 2 };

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
    (PRIORITY[a.phase] ?? 3) - (PRIORITY[b.phase] ?? 3) ||
    (a.distanceM ?? Number.MAX_VALUE) - (b.distanceM ?? Number.MAX_VALUE) ||
    minutesOf(a.delivery.visitTime) - minutesOf(b.delivery.visitTime),
  );
}
