import axios from 'axios';

/** Public OpenStreetMap address service (no API key). */
const NOMINATIM = 'https://nominatim.openstreetmap.org';

/** lat/lng -> { details, address }  (empty values when the lookup fails - the pin still works) */
export async function reverseGeocode(lat, lng) {
  const { data } = await axios.get(`${NOMINATIM}/reverse`, { params: { format: 'jsonv2', lat, lon: lng } });
  return { details: data?.address || {}, address: data?.display_name || '' };
}

/** address text -> list of matches (we only ask for the first one) */
export async function searchAddress(query) {
  const { data } = await axios.get(`${NOMINATIM}/search`, {
    params: { format: 'jsonv2', addressdetails: 1, limit: 1, q: query },
  });
  return data;
}
