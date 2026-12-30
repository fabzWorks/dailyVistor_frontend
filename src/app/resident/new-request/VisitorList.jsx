import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { ArrowLeft, List, Map as MapIcon, MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import { Card, Button, Initials } from '@/global/components';
import { PAKISTAN_MAP_OPTIONS, createTileLayer, pinIcon } from '@/lib/leafletSetup';
import 'leaflet/dist/leaflet.css';
import './VisitorList.css';

const SEARCH_RADIUS_KM = 10;

export function ProviderPicker({ matchedVisitors, searchingProviders, selectedVisitor, setSelectedVisitor, residentLocation, setStep }) {
  const [showMap, setShowMap] = useState(false);

  return (
    <div className="provider-picker-column">
      <div className="provider-picker-row">
        <button onClick={() => setStep('details')} className="provider-picker-button">
          <ArrowLeft className="provider-picker-size-arrowleft" />
        </button>
        <div>
          <h1 className="provider-picker-select-provider-title">Select Provider</h1>
        </div>
        {!searchingProviders && matchedVisitors.some((visitor) => visitor.available) && (
          <button
            type="button"
            onClick={() => setShowMap((visible) => !visible)}
            className="provider-picker-map-toggle"
          >
            {showMap ? <List aria-hidden="true" /> : <MapIcon aria-hidden="true" />}
            {showMap ? 'Show list' : 'Show on map'}
          </button>
        )}
      </div>
      <div key="provider-results" className="provider-picker-panel">
        {searchingProviders ? (
          <p className="provider-picker-finding-nearby-providers-text">Finding nearby providers...</p>
        ) : showMap ? (
          <NearbyProvidersMap
            providers={matchedVisitors}
            residentLocation={residentLocation}
            onSelect={setSelectedVisitor}
          />
        ) : (
          matchedVisitors
            .filter((v) => v.available)
            .map((visitor, i) => (
              <motion.div
                key={visitor.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
              >
                <Card
                  onClick={() => setSelectedVisitor(visitor.id)}
                  className={`provider-picker-card ${selectedVisitor === visitor.id ? 'provider-picker-card-2' : 'provider-picker-card-3'}`}
                >
                  <div className="provider-picker-row-2">
                    <Initials name={visitor.name} className="provider-picker-size-initials" />
                    <div className="provider-picker-panel-2">
                      <p className="provider-picker-text">{visitor.name}</p>
                      <p className="provider-picker-text-2">
                        {visitor.profession}
                        {visitor.area ? ` · ${visitor.area}` : ''}
                      </p>
                      {!!visitor.estimatedMonthly && (
                        <p className="provider-picker-rs-first-month-text">
                          ≈ Rs. {visitor.estimatedMonthly.toLocaleString('en-PK')} first month
                        </p>
                      )}
                      <div className="provider-picker-row-3">
                        <span className="provider-picker-label">
                          <MapPin className="provider-picker-size-mappin" />
                          {visitor.distance}
                        </span>
                        <span className="provider-picker-accepting-label">Accepting</span>
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))
        )}
      </div>
      <div className="provider-picker-panel-3">
        <Button disabled={!selectedVisitor} onClick={() => setStep('summary')} className="provider-picker-size-review-booking-button">
          Review Booking
        </Button>
      </div>
    </div>
  );
}

function NearbyProvidersMap({ providers: allProviders, residentLocation, onSelect }) {
  const mapElement = useRef(null);
  const providers = useMemo(() => allProviders.filter((provider) =>
    provider.available && Number.isFinite(provider.latitude) && Number.isFinite(provider.longitude)), [allProviders]);

  useEffect(() => {
    if (!mapElement.current || !residentLocation || providers.length === 0) return;

    let cancelled = false;
    let map;
    const routeRequests = new AbortController();

    async function openMap() {
      const leafletModule = await import('leaflet');
      if (cancelled || !mapElement.current) return;

      const L = leafletModule.default;
      const residentPoint = [residentLocation.lat, residentLocation.lng];
      map = L.map(mapElement.current, PAKISTAN_MAP_OPTIONS).setView(residentPoint, 12);
      createTileLayer(L, async (url) => {
        const { data } = await axios.get(url, { responseType: 'blob' });
        return data;
      }).addTo(map);

      const radius = L.circle(residentPoint, {
        radius: SEARCH_RADIUS_KM * 1000,
        color: '#6d28d9',
        weight: 2,
        fillColor: '#8b5cf6',
        fillOpacity: 0.08,
      }).addTo(map);
      radius.bindTooltip(`${SEARCH_RADIUS_KM} km provider search area`);

      L.marker(residentPoint, { icon: pinIcon(L, '#2563eb'), zIndexOffset: 1000 })
        .addTo(map)
        .bindTooltip('Your location', { direction: 'top' });

      for (const provider of providers) {
        const point = [provider.latitude, provider.longitude];
        const marker = L.marker(point, { icon: pinIcon(L, '#0f9f8f') }).addTo(map);
        const popup = document.createElement('div');
        const name = document.createElement('strong');
        const distance = document.createElement('p');
        const select = document.createElement('button');
        name.textContent = provider.name;
        distance.textContent = `${provider.distance} away`;
        select.type = 'button';
        select.textContent = 'Select provider';
        select.addEventListener('click', () => onSelect(provider.id));
        popup.append(name, distance, select);
        marker.bindPopup(popup).bindTooltip(provider.name, { direction: 'top' });

        const line = L.polyline([residentPoint, point], {
          color: '#0f9f8f',
          weight: 4,
          opacity: 0.6,
          dashArray: '7 7',
        }).addTo(map);

        const routeUrl = `https://router.project-osrm.org/route/v1/driving/${residentLocation.lng},${residentLocation.lat};${provider.longitude},${provider.latitude}?overview=full&geometries=geojson`;
        fetch(routeUrl, { signal: routeRequests.signal })
          .then((response) => {
            if (!response.ok) throw new Error('Road route unavailable');
            return response.json();
          })
          .then((data) => {
            const coordinates = data.routes?.[0]?.geometry?.coordinates;
            if (!cancelled && coordinates?.length) {
              line.setLatLngs(coordinates.map(([lng, lat]) => [lat, lng]));
              line.setStyle({ color: '#2563eb', dashArray: null, opacity: 0.9 });
            }
          })
          .catch(() => {});
      }

      map.fitBounds(radius.getBounds(), { padding: [24, 24] });
      L.control.scale({ imperial: false }).addTo(map);
      window.setTimeout(() => {
        if (!cancelled && map) map.invalidateSize();
      }, 150);
    }

    void openMap();
    return () => {
      cancelled = true;
      routeRequests.abort();
      if (map) map.remove();
    };
  }, [providers, residentLocation, onSelect]);

  if (!residentLocation || !Number.isFinite(residentLocation.lat) || !Number.isFinite(residentLocation.lng)) {
    return <p className="provider-picker-map-message">Save your address location before opening the provider map.</p>;
  }

  if (providers.length === 0) {
    return <p className="provider-picker-map-message">No providers with saved map locations were found.</p>;
  }

  return (
    <div className="provider-picker-map-wrap">
      <div ref={mapElement} className="provider-picker-map" aria-label="Nearby providers map" />
      <div className="provider-picker-map-legend">
        <span><i className="provider-picker-map-resident-dot" /> Your location</span>
        <span><i className="provider-picker-map-provider-dot" /> Provider</span>
        <span>Blue lines follow roads · radius {SEARCH_RADIUS_KM} km</span>
      </div>
    </div>
  );
}

export function providerCards(result, groups, serviceType) {
  const rows = Array.isArray(result) ? result : result?.providers || [];
  const cards = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const id = String(row.provider_id ?? row.providerId ?? row.id ?? '');
    if (!id) continue;
    const prices = row.priceList ?? [];
    let weeklyCost = 0;
    for (const group of groups) {
      for (const item of group.items) {
        const product = prices.find((price) => price.productName === item.productName);
        weeklyCost += Number(product?.price ?? 0) * item.quantity * group.days.length;
      }
    }

    cards.push({
      id,
      name: String(row.user_name ?? row.userName ?? row.name ?? `Provider ${index + 1}`),
      profession: String(row.service_type ?? row.serviceType ?? serviceType),
      distance: row.distance != null ? `${Number(row.distance).toFixed(1)} km` : 'Nearby',
      available: true,
      area: String(row.area ?? row.address_line ?? ''),
      latitude: Number(row.latitude ?? row.Latitude),
      longitude: Number(row.longitude ?? row.Longitude),
      estimatedMonthly: weeklyCost * 52 / 12,
      priceList: prices.map((product) => ({
        productName: String(product.productName),
        unit: String(product.unit),
        price: Number(product.price),
      })),
    });
  }
  return cards;
}
