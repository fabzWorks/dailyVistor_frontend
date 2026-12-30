'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, MapPin } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

import api from '../../../../lib/axios';
import { projectDateKey, projectNow } from '../../../../lib/projectClock';
import { deliveryPhase, isDeliveryNavigationOpen, isLateTodayDelivery, isProviderOnDuty, time12 } from '../../../../lib/deliveryTime';
import { NavigationView } from '../NavigationView/NavigationView';
import { deliveryCoordinates, formatDistance, haversineM } from '../../../../lib/geo';
import { deliveryToTarget } from '../../../../lib/target';
import { deliveryRows } from '../../../../lib/communityMappers';
import { PAKISTAN_MAP_OPTIONS, createTileLayer, pinIcon } from '../../../../lib/leafletSetup';
import 'leaflet/dist/leaflet.css';
import './VisitorMap.css';

const dateAfter = (dateKey, days) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

const dateLabel = (dateKey, index) => {
  if (index === 0) return 'Today';
  if (index === 1) return 'Tomorrow';
  return new Date(`${dateKey}T12:00:00Z`).toLocaleDateString('en-PK', {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
  });
};

export const VisitorMap = ({ deliveries, position, providerId, providerLocation, serviceRadiusKm, selectedId, onSelect, visitorName, shifts, onStartNavigation, onNear, onArrived }) => {
  const today = projectDateKey();
  const now = projectNow();
  const [selectedDate, setSelectedDate] = useState(today);
  const [dayDeliveries, setDayDeliveries] = useState(deliveries ?? []);
  const [loadingDay, setLoadingDay] = useState(false);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => dateAfter(today, index)), [today]);
  const providerHome = useMemo(() => {
    const lat = Number(providerLocation?.latitude);
    const lng = Number(providerLocation?.longitude);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }, [providerLocation?.latitude, providerLocation?.longitude]);
  const routeOrigin = position ?? providerHome;
  const mapOrigin = providerHome ?? routeOrigin;
  const radius = Number(serviceRadiusKm) > 0 ? Number(serviceRadiusKm) : 10;

  useEffect(() => {
    let cancelled = false;
    setLoadingDay(true);

    if (selectedDate === today) {
      setDayDeliveries((deliveries ?? []).filter((delivery) => String(delivery.attendanceDate ?? today).slice(0, 10) === today));
      setLoadingDay(false);
      return () => { cancelled = true; };
    }

    if (!providerId) {
      setDayDeliveries([]);
      setLoadingDay(false);
      return () => { cancelled = true; };
    }

    api.get(`/attendance/today/${providerId}`, { params: { date: selectedDate } })
      .then((rows) => {
        if (!cancelled) {
          const scheduled = deliveryRows(Array.isArray(rows) ? rows : []);
          const acceptedCoverage = (deliveries ?? []).filter((delivery) =>
            delivery.isCoverageDelivery && String(delivery.attendanceDate ?? '').slice(0, 10) === selectedDate);
          setDayDeliveries([...scheduled, ...acceptedCoverage]);
        }
      })
      .catch(() => {
        if (!cancelled) setDayDeliveries([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDay(false);
      });

    return () => { cancelled = true; };
  }, [deliveries, providerId, selectedDate, today]);

  const stops = useMemo(() => dayDeliveries
    .filter((delivery) => !delivery.isSkipped && !['COMPLETED', 'DECLINED', 'SKIPPED'].includes(String(delivery.visitStatus ?? '').toUpperCase()))
    .map((delivery) => {
      const coords = deliveryCoordinates(delivery);
      return { delivery, distanceM: coords && routeOrigin ? haversineM(routeOrigin, coords) : null };
    })
    .sort((a, b) => (a.distanceM ?? Number.MAX_VALUE) - (b.distanceM ?? Number.MAX_VALUE)), [dayDeliveries, routeOrigin]);
  const mapStops = useMemo(() => dayDeliveries.map((delivery) => ({ delivery })), [dayDeliveries]);

  const selectedStop = stops.find(({ delivery }) => delivery.subscriptionId === selectedId);
  const job = selectedStop?.delivery;
  const target = job ? deliveryToTarget(job, visitorName) : null;

  useEffect(() => {
    if (selectedId != null && !stops.some(({ delivery }) => delivery.subscriptionId === selectedId)) onSelect(null);
  }, [onSelect, selectedId, stops]);

  function renderNavigation() {
    if (selectedDate !== today) return <p className="visitor-map-text-2">Navigation will be available on the service day during its delivery window.</p>;
    if (!job) return <p className="visitor-map-text-2">Select a resident stop, then press Start navigation.</p>;
    if (!target) return <div className="visitor-map-row-2">This resident does not have a saved map location.</div>;
    const phase = deliveryPhase(job, now);
    const tripStarted = ['NAVIGATING', 'ON_THE_WAY'].includes(String(job.visitStatus ?? '').toUpperCase());
    const onDuty = isProviderOnDuty(shifts, now) || Boolean(job.isCoverageDelivery);
    const lateToday = isLateTodayDelivery(job, now);
    const canStart = !tripStarted && phase !== 'arrived' && onDuty && (isDeliveryNavigationOpen(job, now) || lateToday);
    if (!canStart && !tripStarted) {
      return <div className="visitor-map-row-2">{onDuty ? 'Navigation opens during the delivery window.' : 'Navigation is available during your duty hours.'}</div>;
    }
    return (
      <div className="visitor-map-navigation-actions">
        {lateToday && !tripStarted && onDuty && <p className="visitor-map-late-message">You are late. Please hurry!</p>}
        {canStart && (
          <button type="button" className="visitor-map-start-navigation" onClick={async () => {
            try {
              await onStartNavigation(job);
            } catch (error) {
              toast.error(error instanceof Error ? error.message : 'Navigation start nahi ho saki');
            }
          }}>
            Start navigation
          </button>
        )}
        {tripStarted && (
          <NavigationView
            key={`${job.subscriptionId}-${selectedDate}`}
            target={{ ...target, note: job.residentNote }}
            onNear={(eta) => onNear(job, eta)}
            onArrived={() => onArrived(job)}
            arrivedDone={String(job.visitStatus).toUpperCase() === 'ARRIVED'}
          />
        )}
      </div>
    );
  }

  return (
    <div className="visitor-map-column">
      <div className="visitor-map-panel">
        <div>
          <h1 className="visitor-map-route-map-title">Route map</h1>
          <p className="visitor-map-text-3">Choose a day to see scheduled service locations.</p>
        </div>
        <div className="visitor-map-days" role="group" aria-label="Service day">
          {days.map((date, index) => (
            <button key={date} type="button" onClick={() => setSelectedDate(date)} aria-pressed={selectedDate === date}
              className={`visitor-map-day-button ${selectedDate === date ? 'visitor-map-day-button-active' : ''}`}>
              {dateLabel(date, index)}
            </button>
          ))}
        </div>
        <div className="visitor-map-stops" role="group" aria-label="Delivery stops">
          {loadingDay ? <p className="visitor-map-text-2">Loading services…</p> : stops.length ? stops.map(({ delivery: stop, distanceM }) => (
            <button key={stop.subscriptionId} type="button" onClick={() => onSelect(stop.subscriptionId)}
              aria-pressed={stop.subscriptionId === selectedId}
              className={`visitor-map-button ${stop.subscriptionId === selectedId ? 'visitor-map-button-2' : 'visitor-map-button-3'}`}>
              <p className="visitor-map-text-4"><Clock className="visitor-map-size-clock" /> {time12(stop.visitTime)}
                {distanceM != null && <span className="visitor-map-away-label">{formatDistance(distanceM)} away</span>}
              </p>
              <p className="visitor-map-text-5">{stop.residentName}</p>
              <p className="visitor-map-text-6">{stop.residentAddress || 'Address not added'}</p>
            </button>
          )) : (
            <div className="visitor-map-empty-day">
              <MapPin className="visitor-map-size-mappin" />
              <p className="visitor-map-no-stops-left-today-text">No service visits on {dateLabel(selectedDate, days.indexOf(selectedDate))}.</p>
            </div>
          )}
        </div>
      </div>

      <div className="visitor-map-panel-2">
        <ProviderDayMap stops={mapStops} origin={mapOrigin} providerHome={providerHome} radiusKm={radius} selectedId={selectedId} />
        {renderNavigation()}
      </div>
    </div>
  );
};

function ProviderDayMap({ stops, origin, providerHome, radiusKm, selectedId }) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const leafletRef = useRef(null);
  const routeLayerRef = useRef(null);
  const initialCenterRef = useRef(null);
  if (providerHome) initialCenterRef.current = providerHome;
  else if (!initialCenterRef.current && origin) initialCenterRef.current = origin;
  const hasCenter = Boolean(initialCenterRef.current);
  const [mapVersion, setMapVersion] = useState(0);

  useEffect(() => {
    if (!mapElement.current) return;
    const center = providerHome ?? initialCenterRef.current;
    if (!center) return;

    let cancelled = false;
    let map;
    async function openMap() {
      const leafletModule = await import('leaflet');
      if (cancelled || !mapElement.current) return;
      const L = leafletModule.default;
      map = L.map(mapElement.current, PAKISTAN_MAP_OPTIONS).setView([center.lat, center.lng], 13);
      mapRef.current = map;
      leafletRef.current = L;
      setMapVersion((version) => version + 1);
      createTileLayer(L, async (url) => {
        const { data } = await axios.get(url, { responseType: 'blob' });
        return data;
      }).addTo(map);

      let radiusCircle = null;
      const radiusCenter = providerHome;
      if (radiusCenter) {
        radiusCircle = L.circle([radiusCenter.lat, radiusCenter.lng], {
          radius: radiusKm * 1000, color: '#6d28d9', weight: 2, fillColor: '#8b5cf6', fillOpacity: 0.08,
        }).addTo(map).bindTooltip(`${radiusKm} km service radius`);
      }
      if (providerHome) {
        L.marker([providerHome.lat, providerHome.lng], { icon: pinIcon(L, '#2563eb'), zIndexOffset: 1000 })
          .addTo(map).bindTooltip('Provider location', { direction: 'top' });
      }

      if (radiusCircle) map.fitBounds(radiusCircle.getBounds(), { padding: [24, 24], maxZoom: 14 });
      else map.setView([center.lat, center.lng], 13);
      L.control.scale({ imperial: false }).addTo(map);
      window.setTimeout(() => { if (!cancelled && map) map.invalidateSize(); }, 150);
    }

    void openMap();
    return () => {
      cancelled = true;
      mapRef.current = null;
      leafletRef.current = null;
      routeLayerRef.current = null;
      if (map) map.remove();
    };
  }, [hasCenter, providerHome?.lat, providerHome?.lng, radiusKm]);

  const selected = stops.find(({ delivery }) => delivery.subscriptionId === selectedId);
  const selectedDelivery = selected?.delivery;
  const destination = selectedDelivery ? deliveryCoordinates(selectedDelivery) : null;
  const selectedName = selectedDelivery?.residentName || 'Resident';
  const selectedAddress = selectedDelivery?.residentAddress || 'Address not added';
  const selectedTime = selectedDelivery?.visitTime;

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    if (selectedId == null) {
      if (routeLayerRef.current && map.hasLayer(routeLayerRef.current)) map.removeLayer(routeLayerRef.current);
      routeLayerRef.current = null;
      return;
    }
    if (!origin || !destination) return;

    const requests = new AbortController();
    const group = L.layerGroup().addTo(map);
    const line = L.polyline([[origin.lat, origin.lng], [destination.lat, destination.lng]], {
      color: '#0f9f8f', weight: 4, opacity: 0.75, dashArray: '7 7',
    }).addTo(group);
    const marker = L.marker([destination.lat, destination.lng], { icon: pinIcon(L, '#0f9f8f') }).addTo(group);
    const popup = document.createElement('div');
    const name = document.createElement('strong');
    const address = document.createElement('p');
    name.textContent = selectedName;
    address.textContent = `${time12(selectedTime)} · ${selectedAddress}`;
    popup.append(name, address);
    marker.bindPopup(popup).bindTooltip(selected.delivery.residentName || 'Resident', { direction: 'top' });
    routeLayerRef.current = group;
    map.fitBounds(L.latLngBounds([[origin.lat, origin.lng], [destination.lat, destination.lng]]), {
      padding: [32, 32], maxZoom: 15,
    });
    window.setTimeout(() => map.invalidateSize(), 100);

    const routeUrl = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
    fetch(routeUrl, { signal: requests.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Route unavailable');
        return response.json();
      })
      .then((data) => {
        const coordinates = data.routes?.[0]?.geometry?.coordinates;
        if (coordinates?.length && mapRef.current === map) {
          line.setLatLngs(coordinates.map(([lng, lat]) => [lat, lng]));
          line.setStyle({ color: '#2563eb', dashArray: null, opacity: 0.9 });
        }
      })
      .catch(() => {});

    return () => {
      requests.abort();
      if (map.hasLayer(group)) map.removeLayer(group);
      if (routeLayerRef.current === group) routeLayerRef.current = null;
    };
  }, [mapVersion, origin?.lat, origin?.lng, selectedId, destination?.lat, destination?.lng, selectedName, selectedAddress, selectedTime]);

  return (
    <div className="visitor-map-overview-wrap">
      <div ref={mapElement} className="visitor-map-overview" aria-label="Provider service locations map" />
      <div className="visitor-map-overview-legend">
        <span><i className="visitor-map-provider-dot" /> Provider</span>
        <span><i className="visitor-map-resident-dot" /> Resident stop</span>
        <span>Road routes · service radius {radiusKm} km</span>
      </div>
    </div>
  );
}
