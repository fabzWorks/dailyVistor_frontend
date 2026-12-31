'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import 'leaflet/dist/leaflet.css';
import { PAKISTAN_MAP_OPTIONS, createTileLayer, pinIcon } from '../../../lib/leafletSetup';

import { MapPin, Search, Maximize2, X, Loader2 } from 'lucide-react';
import axios from 'axios';
import './LocationPicker.css';

const NOMINATIM = 'https://nominatim.openstreetmap.org';

const DEFAULT_CENTER = [33.6844, 73.0479];

// Parent props come from EditProfile (src/global/components/EditProfile/EditProfile.jsx), UnifiedSignup (src/app/auth/components/signup/UnifiedSignup.jsx).
export default function LocationPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const [message, setMessage] = useState('Search an address or tap anywhere on the map.');

  const mapElement = useRef(null);

  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!open || !mapElement.current || mapRef.current) {
      return;
    }

    let cancelled = false;
    let map = null;

    const initializeMap = async () => {
      const leafletModule = await import('leaflet');

      if (cancelled || !mapElement.current) {
        return;
      }

      const L = leafletModule.default;

      map = L.map(mapElement.current, PAKISTAN_MAP_OPTIONS).setView(
        value ? [value.latitude, value.longitude] : DEFAULT_CENTER,
        value ? 15 : 12,
      );

      createTileLayer(L, async (url) => {
        const { data } = await axios.get(url, { responseType: 'blob' });
        return data;
      }).addTo(map);

      mapRef.current = map;

      const putPin = async (lat, lng, knownAddress) => {
        if (!map) return;

        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
        } else {
          markerRef.current = L.marker([lat, lng], { icon: pinIcon(L) }).addTo(map);
        }

        map.setView([lat, lng], 16);

        let details = {};
        let address = knownAddress || '';

        if (!knownAddress) {
          try {
            const { data } = await axios.get(`${NOMINATIM}/reverse`, {
              params: { format: 'jsonv2', lat, lon: lng },
            });
            const result = { details: data?.address || {}, address: data?.display_name || '' };
            details = result.details;
            address = result.address;
          } catch {
          }
        }

        const location = {
          latitude: lat,
          longitude: lng,
          address,
          city: details.city || details.town || details.village || value?.city || '',
          area: details.suburb || details.neighbourhood || details.road || value?.area || '',
          province: details.state || value?.province || '',
          country: details.country || value?.country || '',
        };

        onChange(location);

        setMessage(address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      };

      map.on('click', (event) => {
        void putPin(event.latlng.lat, event.latlng.lng);
      });

      if (value) {
        markerRef.current = L.marker([value.latitude, value.longitude], { icon: pinIcon(L) }).addTo(map);
      }

      window.setTimeout(() => {
        if (!cancelled && map) {
          map.invalidateSize();
        }
      }, 150);
    };

    void initializeMap();

    return () => {
      cancelled = true;

      if (map) {
        map.remove();
      }

      mapRef.current = null;
      markerRef.current = null;
    };
  }, [open]);

  const searchLocation = async () => {
    if (!query.trim() || !mapRef.current) {
      return;
    }

    setSearching(true);
    setMessage('Searching location...');

    try {
      const { data: results } = await axios.get(`${NOMINATIM}/search`, {
        params: { format: 'jsonv2', addressdetails: 1, limit: 1, q: query },
      });

      if (!results.length) {
        setMessage('Location not found. Try a more complete address.');
        return;
      }

      const found = results[0];

      const lat = Number(found.lat);
      const lng = Number(found.lon);

      const leafletModule = await import('leaflet');
      const L = leafletModule.default;

      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        markerRef.current = L.marker([lat, lng], { icon: pinIcon(L) }).addTo(mapRef.current);
      }

      mapRef.current.setView([lat, lng], 16);

      const responseAddress = found.display_name || query;
      const parts = found.address || {};

      onChange({
        latitude: lat,
        longitude: lng,
        address: responseAddress,
        city: parts.city || parts.town || parts.village || '',
        area: parts.suburb || parts.neighbourhood || parts.road || '',
        province: parts.state || '',
        country: parts.country || '',
      });

      setMessage(responseAddress);
    } catch {
      setMessage('Search failed. Please check your internet connection.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      <div className="location-picker-panel">
        <div className="location-picker-row">
          {/* Child props go to MapPin (lucide-react). */}
          <MapPin className="location-picker-size-mappin" />

          <div className="location-picker-panel-2">
            <p className="location-picker-signup-location-text">Signup location</p>

            <p className="location-picker-text">{value?.address || 'No location selected yet'}</p>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="location-picker-button"
          >
            {/* Child props go to Maximize2 (lucide-react). */}
            <Maximize2 className="location-picker-size-maximize2" />
            Open map
          </button>
        </div>
      </div>

      {open && createPortal(
        <div className="location-picker-column" role="dialog" aria-modal="true" aria-label="Choose location">
          <div className="location-picker-row-2">
            <div className="location-picker-row-3">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void searchLocation();
                  }
                }}
                placeholder="Search area, street or address"
                aria-label="Search area, street or address"
                className="location-picker-field"
              />

              <button
                type="button"
                onClick={() => void searchLocation()}
                aria-label="Search"
                disabled={searching}
                className="location-picker-button-2"
              >
                {searching ? /* Child props go to Loader2 (lucide-react). */ <Loader2 className="location-picker-size-loader2" /> : /* Child props go to Search (lucide-react). */ <Search className="location-picker-size-maximize2" />}
              </button>
            </div>

            <button type="button" onClick={() => setOpen(false)} className="location-picker-button-3" aria-label="Close map">
              {/* Child props go to X (lucide-react). */}
              <X className="location-picker-size-x" />
            </button>
          </div>

          <div ref={mapElement} className="location-picker-panel-3" />

          <div className="location-picker-row-4">
            <p className="location-picker-text-2">{message}</p>

            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={!value}
              className="location-picker-button-4"
            >
              Use this location
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
