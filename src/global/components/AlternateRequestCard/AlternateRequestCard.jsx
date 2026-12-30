import { useEffect, useRef, useState } from 'react';
import { MapPin, Users } from 'lucide-react';
import { motion } from 'motion/react';
import {
  NotificationCardHeader,
  notificationAcceptClass,
  notificationCardClass,
  notificationDeclineClass,
} from '../NotificationLayout/NotificationLayout';
import './AlternateRequestCard.css';
import axios from '@/lib/axios';
import { createTileLayer, PAKISTAN_MAP_OPTIONS, pinIcon } from '@/lib/leafletSetup';
import { formatDistance, haversineM } from '@/lib/geo';
import 'leaflet/dist/leaflet.css';

export function AlternateRequestCard({ request, time, onAccept, onReject, label = 'Alternate', myLocation, ...motionProps }) {
  const [busy, setBusy] = useState(false);

  const respond = async (action) => {
    setBusy(true);
    try {
      await action(request.id);
    } finally {
      setBusy(false);
    }
  };

  const theirPoint = validPoint(request.latitude, request.longitude);
  const myPoint = validPoint(myLocation?.latitude, myLocation?.longitude);
  const distance = theirPoint && myPoint ? formatDistance(haversineM(myPoint, theirPoint)) : null;

  return (
    <motion.article {...motionProps} className={`${notificationCardClass} alternate-request-card-card`}>
      <NotificationCardHeader icon={Users} label={`${label} Request`} time={time} />
      <h2 className="alternate-request-card-heading">{request.name}</h2>
      <p className="alternate-request-card-wants-you-to-be-their-text">{request.name} wants you to be their {label.toLowerCase()}.</p>
      {request.address && (
        <p className="alternate-request-card-text">
          <MapPin aria-hidden="true" className="alternate-request-card-size-mappin" />
          <span className="alternate-request-card-label">{request.address}</span>
        </p>
      )}
      {distance && <p className="alternate-request-card-text-2">{distance} from your saved location</p>}
      <CoworkerLocationMap person={theirPoint} self={myPoint} name={request.name} />
      <p className="alternate-request-card-text-2">Accepting adds you both to each other&apos;s {label}s lists.</p>
      <div className="alternate-request-card-grid">
        <button type="button" disabled={busy} onClick={() => respond(onReject)} className={notificationDeclineClass}>
          Reject
        </button>
        <button type="button" disabled={busy} onClick={() => respond(onAccept)} className={notificationAcceptClass}>
          Accept
        </button>
      </div>
    </motion.article>
  );
}

function validPoint(latitude, longitude) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0)
    ? { lat, lng }
    : null;
}

function CoworkerLocationMap({ person, self, name }) {
  const element = useRef(null);
  useEffect(() => {
    if (!person || !element.current) return undefined;
    let cancelled = false;
    let map;
    const controller = new AbortController();
    async function open() {
      const module = await import('leaflet');
      if (cancelled || !element.current) return;
      const L = module.default;
      map = L.map(element.current, PAKISTAN_MAP_OPTIONS).setView([person.lat, person.lng], 14);
      createTileLayer(L, async (url) => (await axios.get(url, { responseType: 'blob' })).data).addTo(map);
      L.marker([person.lat, person.lng], { icon: pinIcon(L, '#00a990') }).addTo(map).bindTooltip(`${name} · coworker location`);
      if (self) {
        L.marker([self.lat, self.lng], { icon: pinIcon(L, '#5b21b6'), zIndexOffset: 500 }).addTo(map).bindTooltip('Your home');
        const line = L.polyline([[self.lat, self.lng], [person.lat, person.lng]], { color: '#5b21b6', weight: 4, dashArray: '7 6', opacity: 0.75 }).addTo(map);
        map.fitBounds(line.getBounds(), { padding: [26, 26] });
        const url = `https://router.project-osrm.org/route/v1/driving/${self.lng},${self.lat};${person.lng},${person.lat}?overview=full&geometries=geojson`;
        fetch(url, { signal: controller.signal }).then((response) => {
          if (!response.ok) throw new Error('Road route unavailable');
          return response.json();
        }).then((data) => {
          const coords = data.routes?.[0]?.geometry?.coordinates;
          if (!cancelled && coords?.length) line.setLatLngs(coords.map(([lng, lat]) => [lat, lng])).setStyle({ dashArray: null, opacity: 0.9 });
        }).catch(() => {});
      }
      L.control.scale({ imperial: false }).addTo(map);
      window.setTimeout(() => { if (!cancelled && map) map.invalidateSize(); }, 120);
    }
    void open();
    return () => { cancelled = true; controller.abort(); if (map) map.remove(); };
  }, [person?.lat, person?.lng, self?.lat, self?.lng, name]);
  if (!person) return <p className="alternate-request-card-map-missing">Map location has not been saved for this account.</p>;
  return <div ref={element} className="alternate-request-card-map" aria-label="Coworker home location map" />;
}
