import Axios from 'axios';

const axios = Axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { Accept: 'application/json' },
});

function normalizeKeys(value) {
  if (Array.isArray(value)) return value.map(normalizeKeys);
  if (value === null || typeof value !== 'object') return value;

  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    const camel = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
    const name = camel.charAt(0).toLowerCase() + camel.slice(1);
    return [name, normalizeKeys(item)];
  }));
}

axios.interceptors.response.use(
  (response) => response.data === '' ? null : normalizeKeys(response.data),
  (error) => {
    if (Axios.isCancel(error)) throw error;
    const { status, data } = error.response ?? {};
    const validation = data?.errors && Object.values(data.errors).flat()[0];
    const fallback = !status
      ? 'Could not connect to the application backend. Check that ASP.NET is running.'
      : status >= 500
        ? `The backend returned an internal error (${status}). Check the backend log and database schema.`
        : `Backend request failed (${status}).`;
    const failure = new Error(data?.message || validation || data?.title || fallback);
    failure.status = status;
    throw failure;
  },
);

export default axios;
