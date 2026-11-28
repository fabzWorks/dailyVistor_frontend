'use client';

/* =========================================================================
   The actual map. Uses Leaflet with OpenStreetMap tiles (free, no API key).
   This file touches `window`, so it is only ever loaded in the browser
   (see the dynamic() import in NavigationView.tsx).
   ========================================================================= */

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng } from './geo';
import { PAKISTAN_MAP_OPTIONS, createTileLayer, pinIcon } from './leafletSetup';

interface LeafletMapProps {
  destination: LatLng;
  destinationLabel: string;
  visitor: LatLng | null;
  route: LatLng[] | null;
}

const visitorIcon = L.divIcon({
  className: '',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  html: `<div style="position:relative;width:28px;height:28px">
    <span class="animate-ping" style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,.35)"></span>
    <span style="position:absolute;left:6px;top:6px;width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></span>
  </div>`,
});

const destinationIcon = pinIcon(L, '#ef4444');

const LeafletMap: React.FC<LeafletMapProps> = ({ destination, destinationLabel, visitor, route }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const visitorMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const fittedRouteRef = useRef<LatLng[] | null>(null);

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Map limited to Pakistan, tiles are cached in the browser so visited areas work offline.
    const map = L.map(containerRef.current, { zoomControl: true, ...PAKISTAN_MAP_OPTIONS }).setView(
      [destination.lat, destination.lng],
      15
    );
    createTileLayer(L).addTo(map);
    mapRef.current = map;

    // The map often mounts inside a modal that is still animating in.
    const t = setTimeout(() => map.invalidateSize(), 250);

    return () => {
      clearTimeout(t);
      map.remove();
      mapRef.current = null;
      visitorMarkerRef.current = null;
      destMarkerRef.current = null;
      routeLineRef.current = null;
      fittedRouteRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Destination pin.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pos: L.LatLngExpression = [destination.lat, destination.lng];
    if (!destMarkerRef.current) {
      destMarkerRef.current = L.marker(pos, { icon: destinationIcon }).addTo(map);
    } else {
      destMarkerRef.current.setLatLng(pos);
    }
    destMarkerRef.current.bindTooltip(destinationLabel, { direction: 'top', offset: [0, -40] });
  }, [destination.lat, destination.lng, destinationLabel]);

  // Visitor dot (moves as the visitor moves).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !visitor) return;
    const pos: L.LatLngExpression = [visitor.lat, visitor.lng];
    if (!visitorMarkerRef.current) {
      visitorMarkerRef.current = L.marker(pos, { icon: visitorIcon, zIndexOffset: 500 }).addTo(map);
    } else {
      visitorMarkerRef.current.setLatLng(pos);
    }
  }, [visitor]);

  // Route line. The view is fitted to the route once; after that it is left
  // alone so the map doesn't snap back while the visitor is panning around.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }
    if (!route || route.length < 2) return;

    routeLineRef.current = L.polyline(
      route.map(p => [p.lat, p.lng] as L.LatLngTuple),
      { color: '#2563eb', weight: 6, opacity: 0.85, lineJoin: 'round' }
    ).addTo(map);

    if (fittedRouteRef.current === null) {
      fittedRouteRef.current = route;
      map.fitBounds(routeLineRef.current.getBounds(), { padding: [50, 50] });
    }
  }, [route]);

  return <div ref={containerRef} className="h-full w-full" />;
};

export default LeafletMap;
