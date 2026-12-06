import axios from 'axios';
import { estimateRoute } from '@/utils/map/geo';

/**
 * Real driving route from the public OSRM demo server (no API key needed).
 * Falls back to a straight-line estimate when offline or on any error.
 */
export async function fetchRoute(from, to) {
  try {
    const { data } = await axios.get(`https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}`, {
      params: { overview: 'full', geometries: 'geojson' },
      timeout: 7000,
    });
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) throw new Error('No route');
    return {
      points: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      distanceM: route.distance,
      durationS: route.duration,
      source: 'road',
    };
  } catch {
    return estimateRoute(from, to);
  }
}
