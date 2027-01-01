'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigation } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';
import 'leaflet/dist/leaflet.css';
import { projectNow } from '@/lib/projectClock';
import { deliveryDateKey, deliveryPhase } from '@/lib/deliveryTime';
import { deliveryCoordinates, formatDistance } from '@/lib/geo';
import { orderTodayDeliveries } from '@/lib/deliveryOrder';
import { createTileLayer, PAKISTAN_CENTER, PAKISTAN_MAP_OPTIONS, pinIcon } from '@/lib/leafletSetup';
import './VisitorStopsMap.css';

export function VisitorStopsMap({ deliveries = [], position, onNavigate }) {
  const elementRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(null);
  const [leaflet, setLeaflet] = useState(null);
  const today = deliveryDateKey(projectNow());

  const stops = useMemo(() => orderTodayDeliveries(deliveries, position, projectNow())
    .filter(({ delivery }) => {
      const date = String(delivery.attendanceDate ?? '').slice(0, 10) || today;
      const phase = deliveryPhase(delivery);
      return date === today && !['completed', 'declined', 'skipped'].includes(phase) && deliveryCoordinates(delivery);
    })
    .map(({ delivery, distanceM }) => ({ delivery, distanceM, coordinates: deliveryCoordinates(delivery) })), [deliveries, position, today]);

  useEffect(() => {
    let active = true;
    import('leaflet').then((module) => {
      if (!active || !elementRef.current) return;
      const L = module.default;
      const map = L.map(elementRef.current, PAKISTAN_MAP_OPTIONS).setView(PAKISTAN_CENTER, 5);
      createTileLayer(L, async (url) => (await axios.get(url, { responseType: 'blob' })).data).addTo(map);
      mapRef.current = map;
      markersRef.current = L.layerGroup().addTo(map);
      setLeaflet(L);
      window.setTimeout(() => map.invalidateSize(), 250);
    }).catch(() => {});

    return () => {
      active = false;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!leaflet || !mapRef.current || !markersRef.current) return;
    markersRef.current.clearLayers();
    const points = [];
    for (const { delivery, coordinates } of stops) {
      const marker = leaflet.marker([coordinates.lat, coordinates.lng], {
        icon: pinIcon(leaflet, '#2563eb'),
        title: `${delivery.residentName || 'Resident'} location`,
      });
      marker.bindTooltip(delivery.residentName || 'Resident', { permanent: true, direction: 'top', offset: [0, -24] });
      marker.on('click', () => {
        Promise.resolve().then(() => onNavigate(delivery)).catch((error) => toast.error(error instanceof Error ? error.message : 'Navigation start nahi hui'));
      });
      marker.addTo(markersRef.current);
      points.push([coordinates.lat, coordinates.lng]);
    }

    if (points.length > 1) mapRef.current.fitBounds(points, { padding: [36, 36], maxZoom: 14 });
    else if (points.length === 1) mapRef.current.setView(points[0], 14);
  }, [leaflet, stops, onNavigate]);

  return (
    <section className="visitor-stops-map-card" aria-label="Today's service locations">
      <div className="visitor-stops-map-heading">
        <div>
          <h2>Today’s Service Locations</h2>
          <p>{stops.length} remaining {stops.length === 1 ? 'stop' : 'stops'}</p>
        </div>
      </div>
      <div ref={elementRef} className="visitor-stops-map-canvas" />
      {stops.length > 0 && (
        <div className="visitor-stops-map-list" aria-label="Today's resident stops">
          {stops.map(({ delivery, distanceM }) => (
            <article className="visitor-stops-map-stop" key={delivery.subscriptionId}>
              <div className="visitor-stops-map-stop-copy">
                <strong>{delivery.residentName || 'Resident'}</strong>
                <span>{distanceM == null ? 'Distance unavailable' : `${formatDistance(distanceM)} away`}</span>
                <p>{delivery.residentAddress || 'Address not added'}</p>
              </div>
              <button type="button" onClick={() => {
                Promise.resolve().then(() => onNavigate(delivery)).catch((error) => toast.error(error instanceof Error ? error.message : 'Navigation start nahi hui'));
              }} className="visitor-stops-map-navigate">
                <Navigation size={17} aria-hidden="true" /> Navigate
              </button>
            </article>
          ))}
        </div>
      )}
      {!stops.length && <div className="visitor-stops-map-empty">Aaj koi pending service location nahi hai.</div>}
    </section>
  );
}
