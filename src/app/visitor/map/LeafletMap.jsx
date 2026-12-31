'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import axios from 'axios';
import 'leaflet/dist/leaflet.css';

import { PAKISTAN_MAP_OPTIONS, createTileLayer, pinIcon } from '../../../lib/leafletSetup';
import './LeafletMap.css';

const visitorIcon = L.divIcon({
  className: '',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  html: `<div class="leaflet-map-location">
    <span class="leaflet-map-location-pulse"></span>
    <span class="leaflet-map-location-dot"></span>
  </div>`,
});

const destinationIcon = pinIcon(L, '#ef4444');

// Parent props come from NavigationView (src/app/visitor/map/NavigationView.jsx).
const LeafletMap = ({ destination, destinationLabel, visitor, route }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const visitorMarkerRef = useRef(null);
  const destMarkerRef = useRef(null);
  const routeLineRef = useRef(null);
  const fittedRouteRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, { zoomControl: true, ...PAKISTAN_MAP_OPTIONS }).setView([destination.lat, destination.lng], 15);
    createTileLayer(L, async (url) => {
      const { data } = await axios.get(url, { responseType: 'blob' });
      return data;
    }).addTo(map);
    mapRef.current = map;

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
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pos = [destination.lat, destination.lng];
    if (!destMarkerRef.current) {
      destMarkerRef.current = L.marker(pos, { icon: destinationIcon }).addTo(map);
    } else {
      destMarkerRef.current.setLatLng(pos);
    }
    destMarkerRef.current.bindTooltip(destinationLabel, { direction: 'top', offset: [0, -40] });
  }, [destination.lat, destination.lng, destinationLabel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !visitor) return;
    const pos = [visitor.lat, visitor.lng];
    if (!visitorMarkerRef.current) {
      visitorMarkerRef.current = L.marker(pos, { icon: visitorIcon, zIndexOffset: 500 }).addTo(map);
    } else {
      visitorMarkerRef.current.setLatLng(pos);
    }
  }, [visitor]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }
    if (!route || route.length < 2) return;

    routeLineRef.current = L.polyline(
      route.map((p) => [p.lat, p.lng]),
      { color: '#2563eb', weight: 6, opacity: 0.85, lineJoin: 'round' },
    ).addTo(map);

    if (fittedRouteRef.current === null) {
      fittedRouteRef.current = route;
      map.fitBounds(routeLineRef.current.getBounds(), { padding: [50, 50] });
    }
  }, [route]);

  return <div ref={containerRef} className="leaflet-map-panel" />;
};

export default LeafletMap;

