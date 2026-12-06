import { TILE_URL } from '@/config/env';

export { TILE_URL };

/** South-west and north-east corners of Pakistan (a little margin included). */
export const PAKISTAN_BOUNDS = [
  [23.3, 60.5],
  [37.3, 77.9],
];
export const PAKISTAN_CENTER = [30.3753, 69.3451];
export const MIN_ZOOM = 5;
export const MAX_ZOOM = 18;

/** Options to pass to L.map(...) so the map stays inside Pakistan. */
export const PAKISTAN_MAP_OPTIONS = {
  minZoom: MIN_ZOOM,
  maxZoom: MAX_ZOOM,
  maxBounds: PAKISTAN_BOUNDS,
  maxBoundsViscosity: 1.0,
};

/** A map pin drawn with SVG (no image file). The tip of the pin is the exact location. */
export function pinIcon(L, color = '#ef4444') {
  return L.divIcon({
    className: '',
    iconSize: [34, 44],
    iconAnchor: [17, 42],
    popupAnchor: [0, -38],
    html: `<svg width="34" height="44" viewBox="0 0 34 44" xmlns="http://www.w3.org/2000/svg">
      <path d="M17 1C8.7 1 2 7.5 2 15.6 2 26.5 17 43 17 43s15-16.5 15-27.4C32 7.5 25.3 1 17 1z" fill="${color}" stroke="#fff" stroke-width="2"/>
      <circle cx="17" cy="15.5" r="5.5" fill="#fff"/>
    </svg>`,
  });
}

const CACHE_NAME = 'smart-visitor-map-tiles-v1';

/**
 * NOTE: this is the only place that still uses fetch() on purpose - the tile cache needs the raw
 * Response object (Cache Storage), which axios does not give. Everything else uses axios (src/services).
 */
/** Get a tile: from the network (and save a copy), or - when offline - from the saved copy. */
async function loadTileBlob(url) {
  const cache = typeof caches !== 'undefined' ? await caches.open(CACHE_NAME).catch(() => null) : null;
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) throw new Error(`Tile ${response.status}`);
    if (cache) cache.put(url, response.clone()).catch(() => undefined);
    return await response.blob();
  } catch (error) {
    const saved = cache ? await cache.match(url) : undefined;
    if (saved) return await saved.blob();
    throw error;
  }
}

/** Tile layer = normal Leaflet tile layer + the offline cache above. */
export function createTileLayer(L) {
  const CachedTileLayer = L.TileLayer.extend({
    createTile(coords, done) {
      const tile = document.createElement('img');
      tile.alt = '';
      tile.setAttribute('role', 'presentation');
      loadTileBlob(this.getTileUrl(coords))
        .then((blob) => {
          const objectUrl = URL.createObjectURL(blob);
          tile.onload = () => {
            URL.revokeObjectURL(objectUrl);
            done(undefined, tile);
          };
          tile.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            done(new Error('Tile failed'), tile);
          };
          tile.src = objectUrl;
        })
        .catch((error) => done(error, tile));
      return tile;
    },
  });

  return new CachedTileLayer(TILE_URL, {
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    bounds: PAKISTAN_BOUNDS,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
  });
}
