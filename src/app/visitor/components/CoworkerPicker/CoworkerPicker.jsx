import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronRight, Users, X } from 'lucide-react';
import { motion } from 'motion/react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { useAlternateRadiusSearch } from '@/global/components/AlternateRadiusSearch/AlternateRadiusSearch';
import { createTileLayer, PAKISTAN_MAP_OPTIONS, pinIcon } from '../../../../lib/leafletSetup';
import './CoworkerPicker.css';

const emptyNearbySearch = async () => [];

export function CoworkerPicker({
  providerFlow, servicesForDay, alternates, matchesService,
  serviceAlternateIds, cancelProviderFlow, selectProvider, submitProviderRequest,
  providerLocation, serviceRadiusKm, loadNearbyProviders = emptyNearbySearch,
  inviteProvider, invitationStatuses,
}) {
  const search = useAlternateRadiusSearch(providerFlow?.step === 'select', loadNearbyProviders, serviceRadiusKm ?? 5);
  const [sendingId, setSendingId] = useState(null);
  const [locallySentIds, setLocallySentIds] = useState([]);
  const sub = servicesForDay.find((item) => item.id === providerFlow.subId);
  if (!sub) return null;
  const matchingProviders = alternates.filter((provider) => provider.linkedUserId && matchesService(provider.profession, sub.serviceType));
  const selectedProvider = alternates.find((provider) => provider.id === serviceAlternateIds[sub.id]);
  const nearbyProviders = search.rows.filter((provider) => matchesService(provider.serviceName || provider.profession, sub.serviceType));

  const sendCoworkerRequest = async (provider) => {
    if (!inviteProvider || sendingId != null) return;
    setSendingId(provider.userId);
    try {
      await inviteProvider(provider.userId, search.radiusKm);
      setLocallySentIds((previous) => [...new Set([...previous, String(provider.userId)])]);
      toast.success(`Coworker request sent to ${provider.name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Coworker request send nahi hui');
    } finally {
      setSendingId(null);
    }
  };

  return createPortal(
    <div className="coworker-picker-row">
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className={`coworker-picker-panel ${providerFlow.step === 'select' ? 'coworker-picker-panel-with-map' : ''}`}
      >
        <div className="coworker-picker-row-2">
          <div>
            <p className="coworker-picker-text">
              {providerFlow.step === 'select' ? 'Choose coworker' : 'Confirm service transfer'}
            </p>
            <p className="coworker-picker-text-2">
              {providerFlow.step === 'select'
                ? `Only providers offering ${sub.serviceType}`
                : `${sub.residentName} · ${sub.visitTime}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => cancelProviderFlow(sub.id)}
            className="coworker-picker-button"
            aria-label="Close"
          >
            <X className="coworker-picker-size-x" />
          </button>
        </div>

        <div className="coworker-picker-panel-2">
          {providerFlow.step === 'select' &&
            <>
              {matchingProviders.length > 0 && <div className="coworker-picker-panel-3">
                {matchingProviders.map((provider) => (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => selectProvider(sub.id, provider.id)}
                    className="coworker-picker-button-2"
                  >
                    <span className="coworker-picker-label">
                      {provider.name
                        .split(' ')
                        .map((word) => word[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <span className="coworker-picker-label-2">
                      <span className="coworker-picker-label-3">{provider.name}</span>
                      <span className="coworker-picker-label-4">
                        {provider.profession} · {provider.relationship}
                      </span>
                    </span>
                    <ChevronRight className="coworker-picker-size-chevronright" />
                  </button>
                ))}
              </div>}

              <div className="coworker-picker-nearby-heading">
                <div>
                  <p className="coworker-picker-text-3">Nearby {sub.serviceType} providers</p>
                  <p className="coworker-picker-text-2">Select a marker or send a coworker request.</p>
                </div>
                <span className="coworker-picker-radius-label">Within {search.radiusKm || 5} km</span>
              </div>
              <NearbyProviderMap
                center={providerLocation}
                radiusKm={Number(search.radiusKm) || 5}
                providers={nearbyProviders}
              />

              {search.loading && <p className="coworker-picker-nearby-message">Searching nearby providers…</p>}
              {search.error && <p className="coworker-picker-nearby-error">{search.error}</p>}
              {!search.loading && !search.error && nearbyProviders.length === 0 && (
                <div className="coworker-picker-panel-4">
                  <AlertTriangle className="coworker-picker-size-alerttriangle" />
                  <p className="coworker-picker-no-matching-coworkers-text">
                    {matchingProviders.length ? 'No other nearby providers found' : 'No nearby providers found'}
                  </p>
                  <p className="coworker-picker-invite-a-coworker-who-provides-text">
                    Try a larger radius or check again later.
                  </p>
                </div>
              )}
              <div className="coworker-picker-nearby-list">
                {nearbyProviders.map((provider) => {
                  const status = invitationStatuses?.get(Number(provider.userId));
                  const alreadyAdded = status === 'ACCEPTED' || alternates.some((item) => String(item.linkedUserId) === String(provider.userId));
                  const pending = status === 'PENDING' || locallySentIds.includes(String(provider.userId));
                  return (
                    <div className="coworker-picker-nearby-card" key={provider.userId}>
                      <div className="coworker-picker-nearby-copy">
                        <Users className="coworker-picker-nearby-icon" />
                        <div>
                          <p className="coworker-picker-label-3">{provider.name}</p>
                          <p className="coworker-picker-label-4">{provider.distanceKm} km · {provider.address || 'Nearby'}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyAdded || pending || sendingId != null}
                        onClick={() => void sendCoworkerRequest(provider)}
                        className="coworker-picker-nearby-request"
                      >
                        {alreadyAdded ? 'Coworker' : pending ? 'Request sent' : sendingId === provider.userId ? 'Sending…' : 'Request'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>}

          {providerFlow.step === 'confirm' && selectedProvider && (
            <div className="coworker-picker-panel-5">
              <div className="coworker-picker-panel-6">
                <p className="coworker-picker-specific-service-text">Specific service</p>
                <p className="coworker-picker-text-3">{sub.serviceType}</p>
                <p className="coworker-picker-text-4">{sub.residentName}</p>
                <p className="coworker-picker-text-2">{sub.residentAddress}</p>
                <div className="coworker-picker-panel-7" />
                <p className="coworker-picker-specific-service-text">Transfer to</p>
                <div className="coworker-picker-row-3">
                  <span className="coworker-picker-label-5">
                    {selectedProvider.name
                      .split(' ')
                      .map((word) => word[0])
                      .slice(0, 2)
                      .join('')}
                  </span>
                  <div>
                    <p className="coworker-picker-text-5">{selectedProvider.name}</p>
                    <p className="coworker-picker-text-6">{selectedProvider.profession}</p>
                  </div>
                </div>
              </div>

              <p className="coworker-picker-text-7">
                Confirm the changes to send a coverage request for this resident.
              </p>

              <div className="coworker-picker-grid">
                <button
                  type="button"
                  onClick={() => cancelProviderFlow(sub.id)}
                  className="coworker-picker-button-3"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => submitProviderRequest(sub.id)}
                  className="coworker-picker-button-4"
                >
                  Confirm assignment
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

function NearbyProviderMap({ center, radiusKm, providers }) {
  const elementRef = useRef(null);
  const mapRef = useRef(null);
  const leafletRef = useRef(null);
  const markersRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const latitude = Number(center?.latitude);
  const longitude = Number(center?.longitude);
  const hasCenter = Number.isFinite(latitude) && Number.isFinite(longitude);

  useEffect(() => {
    if (!hasCenter || !elementRef.current) return;
    let cancelled = false;
    let map;
    async function openMap() {
      const leafletModule = await import('leaflet');
      if (cancelled || !elementRef.current) return;
      const L = leafletModule.default;
      map = L.map(elementRef.current, PAKISTAN_MAP_OPTIONS).setView([latitude, longitude], 12);
      mapRef.current = map;
      leafletRef.current = L;
      markersRef.current = L.layerGroup().addTo(map);
      createTileLayer(L, async (url) => {
        const { data } = await axios.get(url, { responseType: 'blob' });
        return data;
      }).addTo(map);
      const radius = L.circle([latitude, longitude], {
        radius: radiusKm * 1000, color: '#6d28d9', weight: 2, fillColor: '#8b5cf6', fillOpacity: 0.07,
      }).addTo(map);
      L.marker([latitude, longitude], { icon: pinIcon(L, '#2563eb'), zIndexOffset: 1000 })
        .addTo(map).bindTooltip('Your location', { direction: 'top' });
      map.fitBounds(radius.getBounds(), { padding: [16, 16], maxZoom: 13 });
      window.setTimeout(() => { if (!cancelled) map.invalidateSize(); }, 100);
      setMapReady(true);
    }
    openMap();
    return () => {
      cancelled = true;
      setMapReady(false);
      if (map) map.remove();
      mapRef.current = null;
      leafletRef.current = null;
      markersRef.current = null;
    };
  }, [hasCenter, latitude, longitude, radiusKm]);

  useEffect(() => {
    const L = leafletRef.current;
    const markers = markersRef.current;
    if (!mapReady || !L || !markers) return;
    markers.clearLayers();
    providers.forEach((provider) => {
      const lat = Number(provider.latitude);
      const lng = Number(provider.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      L.marker([lat, lng], { icon: pinIcon(L, '#00a990') })
        .addTo(markers)
        .bindTooltip(`${provider.name} · ${provider.distanceKm} km`, { direction: 'top' });
    });
  }, [mapReady, providers]);

  if (!hasCenter) return <p className="coworker-picker-nearby-message">Add your location in Profile to see providers on the map.</p>;
  return <div ref={elementRef} className="coworker-picker-nearby-map" aria-label="Nearby service providers map" />;
}
