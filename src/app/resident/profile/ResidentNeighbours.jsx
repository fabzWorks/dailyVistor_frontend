'use client';

import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MapPin, Phone, Plus, Trash2, X, Home, Users } from 'lucide-react';
import { AlternateRadiusSearch } from '@/global/components';
import axios from '@/lib/axios';
import { PAKISTAN_MAP_OPTIONS, createTileLayer, pinIcon } from '@/lib/leafletSetup';
import { toast } from 'sonner';

export function ResidentNeighbours({
  discovering = false, search, neighbours, invitationStatuses,
  onOpenDiscovery, onCloseDiscovery, onSaveAlternate, onDeleteAlternate, onInviteAlternate,
}) {
  const mapElement = useRef(null);
  useEffect(() => {
    if (!discovering || !mapElement.current || search.rows.length === 0) return undefined;
    const origin = search.rows[0];
    const lat = Number(origin.originLatitude);
    const lng = Number(origin.originLongitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
    let cancelled = false;
    let map;
    async function openMap() {
      const module = await import('leaflet');
      if (cancelled || !mapElement.current) return;
      const L = module.default;
      map = L.map(mapElement.current, PAKISTAN_MAP_OPTIONS).setView([lat, lng], 13);
      createTileLayer(L, async (url) => (await axios.get(url, { responseType: 'blob' })).data).addTo(map);
      const radius = L.circle([lat, lng], {
        radius: search.radiusKm * 1000,
        color: '#5b21b6',
        weight: 2,
        fillColor: '#8b5cf6',
        fillOpacity: 0.08,
      }).addTo(map);
      radius.bindTooltip(`${search.radiusKm} km neighbour search area`);
      L.marker([lat, lng], { icon: pinIcon(L, '#5b21b6'), zIndexOffset: 1000 }).addTo(map).bindTooltip('Your home');
      for (const resident of search.rows) {
        const residentLat = Number(resident.latitude);
        const residentLng = Number(resident.longitude);
        if (!Number.isFinite(residentLat) || !Number.isFinite(residentLng)) continue;
        L.marker([residentLat, residentLng], { icon: pinIcon(L, '#00a990') })
          .addTo(map)
          .bindTooltip(`${resident.name} · ${resident.distanceKm.toFixed(2)} km away`);
      }
      map.fitBounds(radius.getBounds(), { padding: [20, 20] });
      L.control.scale({ imperial: false }).addTo(map);
      window.setTimeout(() => { if (!cancelled && map) map.invalidateSize(); }, 120);
    }
    void openMap();
    return () => { cancelled = true; if (map) map.remove(); };
  }, [discovering, search.rows, search.radiusKm]);

  const sendAlternateRequest = async (resident) => {
    try {
      await onInviteAlternate(resident.userId, search.radiusKm);
      toast.success(`Neighbour request sent to ${resident.name}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Invitation send nahi hui');
    }
  };

  const handleDeleteNeighbour = async (id) => {
    try {
      if (onDeleteAlternate && Number.isFinite(Number(id))) await onDeleteAlternate(Number(id));
      toast.success('Neighbour removed');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not remove neighbour');
    }
  };

  const addManualAlternate = async () => {
    const name = window.prompt('Neighbour ka naam:')?.trim();
    if (!name) return;
    const phone = window.prompt('Neighbour ka phone number:')?.trim();
    if (!phone) return;
    const address = window.prompt('Address (optional):')?.trim() || undefined;
    try {
      if (!onSaveAlternate) throw new Error('Could not connect to save the neighbour.');
      await onSaveAlternate({ name, phone, address });
      toast.success('Neighbour database mein save ho gaya');
      onCloseDiscovery();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save neighbour');
    }
  };

  if (discovering) {
    return (
      <div className="resident-profile-column">
        <div className="resident-profile-row">
          <button onClick={onCloseDiscovery} className="resident-profile-button">
            <X className="resident-profile-size-x" />
          </button>
          <div>
            <h1 className="resident-profile-add-neighbour-title">Add Neighbour</h1>
            <p className="resident-profile-residents-near-your-saved-location-text">Residents near your saved location</p>
          </div>
        </div>

        <div className="resident-profile-panel">
          <AlternateRadiusSearch search={search} theme="blue" />
          <div className="resident-neighbour-map-wrap">
            {search.rows.length > 0 ? <div ref={mapElement} className="resident-neighbour-map" aria-label="Nearby residents within search radius" /> : <p className="resident-neighbour-map-empty">Nearby residents will appear on the map when found.</p>}
            <div className="resident-neighbour-map-legend"><span><i className="resident-neighbour-map-home" /> Your home</span><span><i className="resident-neighbour-map-person" /> Nearby resident</span><span>Radius {search.radiusKm} km</span></div>
          </div>
          <div className="resident-profile-row-2">
            <Users className="resident-profile-size-users" />
            <p className="resident-profile-text">
              Registered residents near your saved location can receive a neighbour request. They appear in your Out of Station neighbour list after accepting it.
            </p>
          </div>

          <div className="resident-profile-row-3">
            <p className="resident-profile-closest-first-text">Closest first</p>
          </div>

          <button onClick={() => void addManualAlternate()} className="resident-profile-add-neighbour-manually-button">
            Add Neighbour Manually
          </button>
          {!search.loading && !search.error && search.rows.length === 0 && (
            <p className="resident-profile-text-2">
              No residents found within {search.radiusKm} km of your saved location.
            </p>
          )}
          {search.rows.map((resident) => {
            const status = invitationStatuses.get(resident.userId);
            const pending = status === 'PENDING';
            const alreadyAdded = status === 'ACCEPTED' ||
              neighbours.some((n) => n.linkedUserId != null && Number(n.linkedUserId) === Number(resident.userId));
            return (
              <div key={resident.userId} className="resident-profile-panel-2">
                <div className="resident-profile-row-4">
                  <div className="resident-profile-row-5">
                    {resident.name
                      .split(' ')
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div className="resident-profile-panel-3">
                    <div className="resident-profile-row-6">
                      <p className="resident-profile-text-3">{resident.name}</p>
                    </div>
                    <p className="resident-profile-km-away-text">{resident.distanceKm.toFixed(2)} km away</p>
                    <p className="resident-profile-text-4">{resident.address}</p>
                  </div>
                </div>
                <button
                  disabled={pending || alreadyAdded}
                  onClick={() => void sendAlternateRequest(resident)}
                  className={`resident-profile-button-2 ${
                    pending || alreadyAdded ? 'resident-profile-button-3' : 'resident-profile-button-4'
                  }`}
                >
                  {alreadyAdded ? 'Already added' : pending ? 'Request sent' : 'Send neighbour request'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="resident-profile-panel-13">
      <div className="resident-profile-row-3">
        <div>
          <h2 className="resident-profile-my-neighbours-heading">My Neighbours</h2>
          <p className="resident-profile-km-away-text">Receive your deliveries when you are out of station</p>
        </div>
        <button
          onClick={onOpenDiscovery}
          className="resident-profile-add-neighbour-button"
        >
          <Plus className="resident-profile-size-plus" />
          Add Neighbour
        </button>
      </div>

      {neighbours.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="resident-profile-panel-14"
        >
          <div className="resident-profile-row-14">
            <Home className="resident-profile-size-home" />
          </div>
          <p className="resident-profile-no-neighbours-added-text">No Neighbours Added</p>
          <p className="resident-profile-text-12">
            Add neighbours so they can receive your deliveries when you are away
          </p>
          <button
            onClick={onOpenDiscovery}
            className="resident-profile-add-neighbour-button-2"
          >
            <Plus className="resident-profile-size-plus" />
            Add Neighbour
          </button>
        </motion.div>
      ) : (
        <div className="resident-profile-panel-15">
          <AnimatePresence>
            {neighbours.map((nb, i) => (
              <motion.div
                key={nb.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ delay: i * 0.04 }}
                className="resident-profile-panel-2"
              >
                <div className="resident-profile-row-4">
                  <div className="resident-profile-row-15">
                    <span className="resident-profile-label-2">
                      {nb.name
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                  </div>
                  <div className="resident-profile-panel-3">
                    <p className="resident-profile-text-13">{nb.name}</p>
                    <div className="resident-profile-row-16">
                      <Phone className="resident-profile-size-phone" />
                      <span className="resident-profile-residents-near-your-saved-location-text">{nb.phone}</span>
                    </div>
                    <div className="resident-profile-row-9">
                      <MapPin className="resident-profile-size-mappin-2" />
                      <span className="resident-profile-label-3">{nb.address}</span>
                    </div>
                    {nb.location && nb.location !== nb.address && (
                      <span className="resident-profile-label-4">
                        {nb.location}
                      </span>
                    )}
                  </div>
                  <div className="resident-profile-column-3">
                    <button
                      onClick={() => handleDeleteNeighbour(nb.id)}
                      className="resident-profile-button-10"
                    >
                      <Trash2 className="resident-profile-size-trash2" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
