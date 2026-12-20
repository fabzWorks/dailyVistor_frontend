import { TILE_URL } from './env';

export { TILE_URL };

export const PAKISTAN_BOUNDS = [
  [23.3, 60.5],
  [37.3, 77.9],
];
export const PAKISTAN_CENTER = [30.3753, 69.3451];
export const MIN_ZOOM = 5;
export const MAX_ZOOM = 18;

export const PAKISTAN_MAP_OPTIONS = {
  minZoom: MIN_ZOOM,
  maxZoom: MAX_ZOOM,
  maxBounds: PAKISTAN_BOUNDS,
  maxBoundsViscosity: 1.0,
  // A pending zoom transition can outlive a map when the user switches screens.
  zoomAnimation: false,
};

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

async function loadTileBlob(url, requestTile) {
  const cache = typeof caches !== 'undefined' ? await caches.open(CACHE_NAME).catch(() => null) : null;
  try {
    const tile = await requestTile(url);
    if (cache) cache.put(url, new Response(tile)).catch(() => undefined);
    return tile;
  } catch (error) {
    const saved = cache ? await cache.match(url) : undefined;
    if (saved) return await saved.blob();
    throw error;
  }
}

export function createTileLayer(L, requestTile) {
  const CachedTileLayer = L.TileLayer.extend({
    createTile(coords, done) {
      const tile = document.createElement('img');
      tile.alt = '';
      tile.setAttribute('role', 'presentation');
      loadTileBlob(this.getTileUrl(coords), requestTile)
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
