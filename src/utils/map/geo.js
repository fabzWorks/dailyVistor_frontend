/** Alert the resident when the visitor is this many minutes away. */
export const ARRIVAL_ALERT_MINUTES = 10;

const EARTH_RADIUS_M = 6371000;
const toRad = (deg) => (deg * Math.PI) / 180;

export function haversineM(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function deliveryCoordinates(delivery) {
  const { residentLatitude, residentLongitude } = delivery;
  if (!String(residentLatitude ?? '').trim() || !String(residentLongitude ?? '').trim()) return null;
  const lat = Number(residentLatitude);
  const lng = Number(residentLongitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) {
    return null;
  }
  return { lat, lng };
}

/** Used when the routing service can't be reached: road factor 1.3, 25 km/h. */
export function estimateRoute(from, to) {
  const distanceM = haversineM(from, to) * 1.3;
  return {
    points: [from, to],
    distanceM,
    durationS: distanceM / (25000 / 3600),
    source: 'estimate',
  };
}

/** The point `fraction` (0..1) of the way along a polyline, measured by distance. */
export function pointAlong(points, fraction) {
  if (points.length === 0) return { lat: 0, lng: 0 };
  if (points.length === 1 || fraction <= 0) return points[0];
  if (fraction >= 1) return points[points.length - 1];

  const segments = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const len = haversineM(points[i - 1], points[i]);
    segments.push(len);
    total += len;
  }
  if (total === 0) return points[0];

  let target = total * fraction;
  for (let i = 0; i < segments.length; i++) {
    if (target <= segments[i]) {
      const t = segments[i] === 0 ? 0 : target / segments[i];
      return {
        lat: points[i].lat + (points[i + 1].lat - points[i].lat) * t,
        lng: points[i].lng + (points[i + 1].lng - points[i].lng) * t,
      };
    }
    target -= segments[i];
  }
  return points[points.length - 1];
}

export function formatDistance(m) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

export function formatEta(seconds) {
  const mins = Math.max(0, Math.ceil(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
