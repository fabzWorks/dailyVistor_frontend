import axios from 'axios';
import { getApiUrl } from '@/config/env';

/**
 * The ONE axios instance used for every call to the backend.
 * Everything that is common to all requests lives here:
 *   - base URL (config/env.js)
 *   - JSON handling (empty body -> null, non-JSON body -> plain text)
 *   - a GET is tried twice (the backend may just be restarting); writes are sent once so nothing is saved twice
 *   - every failure is turned into a normal `Error` with a readable `message`
 *
 * Want to send a token later (JWT)? Add it in the request interceptor below.
 */
const http = axios.create({
  headers: { Accept: 'application/json' },
  transformResponse: [
    (raw) => {
      if (typeof raw !== 'string') return raw;
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    },
  ],
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

http.interceptors.request.use((config) => {
  config.baseURL = getApiUrl();
  // const token = ...; if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const { config, response } = error;

    // ---- No answer at all: backend is off / unreachable ----
    if (!response) {
      const isRead = !config?.method || config.method.toLowerCase() === 'get';
      if (config && isRead && !config.__retried) {
        config.__retried = true;
        await sleep(700);
        return http.request(config);
      }
      const url = getApiUrl();
      return Promise.reject(
        new Error(
          `Backend se connection nahi ho saka (${url}). Backend window mein "Now listening on: http://0.0.0.0:5298" dikhna chahiye aur ${url}/api/health kholne par {"status":"ok"} aana chahiye. Agar nahi: start-backend.bat chalayein aur MySQL ON karein.`,
        ),
      );
    }

    // ---- Backend answered with an error status ----
    const data = response.data;
    const firstValidationError = data?.errors ? Object.values(data.errors).flat()[0] : undefined;
    const failure = new Error(data?.message || firstValidationError || data?.title || `Request failed (${response.status})`);
    failure.status = response.status;
    failure.data = data;
    return Promise.reject(failure);
  },
);

/**
 * Small helper: `api('/api/x', { method: 'POST', data: {...}, params: {...} })` -> response data.
 * `config` is a normal axios request config.
 */
export async function api(path, config = {}) {
  const url = path.startsWith('/') ? path : `/${path}`;
  const response = await http.request({ url, ...config });
  return response.data;
}

export default http;
