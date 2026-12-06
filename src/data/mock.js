// Empty initial values: real records are loaded from the ASP.NET Core API.
// These exports remain only as TypeScript-compatible empty states for older UI components.
export const MOCK_VISITOR_PROFILE = {
  id: '',
  name: '',
  email: '',
  profession: '',
  status: 'Available',
  totalJobs: 0,
  geofence: [],
};
export const CURRENT_RESIDENT_ID = '';
export const CURRENT_USER = MOCK_VISITOR_PROFILE;
export const MOCK_RESIDENT_PROFILE = {
  id: '',
  name: '',
  address: '',
  coordinates: { lat: 0, lng: 0 },
  outOfStation: { enabled: false },
};
export const MOCK_SUBSCRIPTIONS = [];
export const MOCK_ATTENDANCE = [];
export const MOCK_JOBS = [];
export const MOCK_PAYMENTS = [];
export const MOCK_VISITORS = [];
export const MOCK_NEIGHBOURS = [];
export const MOCK_VISITOR_ALTERNATES = [];
export const MOCK_VISITOR_SHIFTS = [];
export const MOCK_REQUESTS = [];

// Cross-app request shape shared by the resident and visitor interfaces.
