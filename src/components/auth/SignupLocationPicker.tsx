
'use client';

import React, { useEffect, useRef, useState } from 'react';

import type {
  Map as LeafletMap,
  Marker as LeafletMarker,
  LatLngExpression,
  LeafletMouseEvent,
} from 'leaflet';

import 'leaflet/dist/leaflet.css';
import { PAKISTAN_MAP_OPTIONS, createTileLayer, pinIcon } from '../map/leafletSetup';

import {
  MapPin,
  Search,
  Maximize2,
  X,
  Loader2,
} from 'lucide-react';

export interface PickedLocation {
  latitude: number;
  longitude: number;
  address: string;
  city: string;
  area: string;
  province: string;
  country: string;
}

interface Props {
  value: PickedLocation | null;
  onChange: (location: PickedLocation) => void;
}

const DEFAULT_CENTER: LatLngExpression = [33.6844, 73.0479];

export default function SignupLocationPicker({
  value,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const [message, setMessage] = useState(
    'Search an address or tap anywhere on the map.'
  );

  const mapElement = useRef<HTMLDivElement>(null);

  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);

  // Initialize map when the full-screen map opens
  useEffect(() => {
    if (!open || !mapElement.current || mapRef.current) {
      return;
    }

    let cancelled = false;
    let map: LeafletMap | null = null;

    const initializeMap = async () => {
      // Load Leaflet only in the browser
      const leafletModule = await import('leaflet');

      if (cancelled || !mapElement.current) {
        return;
      }

      const L = leafletModule.default;

      // Map limited to Pakistan; tiles are cached so visited areas still show offline.
      map = L.map(mapElement.current, PAKISTAN_MAP_OPTIONS).setView(
        value
          ? [value.latitude, value.longitude]
          : DEFAULT_CENTER,
        value ? 15 : 12
      );

      createTileLayer(L).addTo(map);

      mapRef.current = map;

      const putPin = async (
        lat: number,
        lng: number,
        knownAddress?: string
      ) => {
        if (!map) return;

        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
        } else {
          markerRef.current = L.marker([lat, lng], { icon: pinIcon(L) }).addTo(map);
        }

        map.setView([lat, lng], 16);

        let details: any = {};
        let address = knownAddress || '';

        if (!knownAddress) {
          try {
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
            );

            if (response.ok) {
              const result = await response.json();

              details = result.address || {};
              address = result.display_name || '';
            }
          } catch {
            // Pin will still work if address lookup fails.
          }
        }

        const location: PickedLocation = {
          latitude: lat,
          longitude: lng,
          address,
          city:
            details.city ||
            details.town ||
            details.village ||
            value?.city ||
            '',
          area:
            details.suburb ||
            details.neighbourhood ||
            details.road ||
            value?.area ||
            '',
          province: details.state || value?.province || '',
          country: details.country || value?.country || '',
        };

        onChange(location);

        setMessage(
          address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`
        );
      };

      map.on('click', (event: LeafletMouseEvent) => {
        void putPin(
          event.latlng.lat,
          event.latlng.lng
        );
      });

      if (value) {
        markerRef.current = L.marker(
          [value.latitude, value.longitude],
          { icon: pinIcon(L) }
        ).addTo(map);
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

  // Search location by address
  const searchLocation = async () => {
    if (!query.trim() || !mapRef.current) {
      return;
    }

    setSearching(true);
    setMessage('Searching location...');

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&q=${encodeURIComponent(query)}`
      );

      if (!response.ok) {
        throw new Error('Location search failed');
      }

      const results = await response.json();

      if (!results.length) {
        setMessage(
          'Location not found. Try a more complete address.'
        );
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
        markerRef.current = L.marker(
          [lat, lng],
          { icon: pinIcon(L) }
        ).addTo(mapRef.current);
      }

      mapRef.current.setView([lat, lng], 16);

      const responseAddress = found.display_name || query;
      const parts = found.address || {};

      onChange({
        latitude: lat,
        longitude: lng,
        address: responseAddress,
        city:
          parts.city ||
          parts.town ||
          parts.village ||
          '',
        area:
          parts.suburb ||
          parts.neighbourhood ||
          parts.road ||
          '',
        province: parts.state || '',
        country: parts.country || '',
      });

      setMessage(responseAddress);
    } catch {
      setMessage(
        'Search failed. Please check your internet connection.'
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      {/* Signup location preview */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-blue-600" />

          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-700">
              Signup location
            </p>

            <p className="truncate text-xs text-slate-500">
              {value?.address || 'No location selected yet'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white"
          >
            <Maximize2 className="h-4 w-4" />
            Open map
          </button>
        </div>
      </div>

      {/* Full-screen map */}
      {open && (
        <div className="fixed inset-0 z-[10000] flex flex-col bg-white">
          {/* Search bar */}
          <div className="flex items-center gap-2 border-b p-3">
            <div className="flex min-w-0 flex-1 gap-2">
              <input
                value={query}
                onChange={(event) =>
                  setQuery(event.target.value)
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    void searchLocation();
                  }
                }}
                placeholder="Search area, street or address"
                className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none focus:border-blue-500"
              />

              <button
                type="button"
                onClick={() => void searchLocation()}
                disabled={searching}
                className="rounded-xl bg-blue-600 px-3 text-white disabled:opacity-50"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-2 hover:bg-slate-100"
              aria-label="Close map"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Map area */}
          <div
            ref={mapElement}
            className="min-h-0 flex-1"
          />

          {/* Bottom location details */}
          <div className="flex items-center justify-between gap-3 border-t bg-white p-3">
            <p className="min-w-0 flex-1 truncate text-xs text-slate-600">
              {message}
            </p>

            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={!value}
              className="rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-40"
            >
              Use this location
            </button>
          </div>
        </div>
      )}
    </>
  );
}
