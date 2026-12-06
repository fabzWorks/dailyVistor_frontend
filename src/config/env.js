/**
 * Environment settings in ONE place.
 *
 * NEXT_PUBLIC_API_URL  -> base URL of the ASP.NET Core backend (see .env.example).
 * If it is not set, the same host the page was opened on is used with port 5298
 * (works for localhost AND for a LAN address / phone).
 */
export const getApiUrl = () =>
  (
    process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname ? `http://${window.location.hostname}:5298` : 'http://localhost:5298')
  ).replace(/\/$/, '');

export const API_URL = getApiUrl();

/** Map tile server. Default = OpenStreetMap. Set NEXT_PUBLIC_TILE_URL for your own (offline) tile server (README -> "Offline map"). */
export const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
