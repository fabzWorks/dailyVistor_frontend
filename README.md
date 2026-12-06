# Smart Visitor Management App

A web app that connects **residents** with their daily **service providers (visitors)** such as milkman, newspaper
delivery and garbage collector. Residents request a service, providers accept it, the provider navigates to the
house on a map, and the resident gets live updates, notifications and a monthly bill.

- **Framework:** Next.js (App Router) + React 18 — written in **JavaScript** (no TypeScript)
- **Styling:** Tailwind CSS v4 + shadcn/ui (Radix) components
- **API calls:** **axios** (one shared client in `src/services/http.js`)
- **Map:** Leaflet + OpenStreetMap (Pakistan only, offline tile cache), routes from OSRM
- **Backend:** separate ASP.NET Core Web API + MySQL (not part of this repo)

---

## 1. Quick start

**You need:** Node.js 18.18 or newer, the backend running (see section 8).

```bash
npm install
cp .env.example .env.local      # then edit the API url if needed
npm run dev                     # http://localhost:3000
```

Production:

```bash
npm run build
npm start
```

| Command         | What it does                         |
|-----------------|--------------------------------------|
| `npm run dev`   | Development server with hot reload   |
| `npm run build` | Production build                     |
| `npm start`     | Run the production build             |

### Environment variables (`.env.local`)

| Variable               | Required | Meaning                                                                                      |
|------------------------|----------|----------------------------------------------------------------------------------------------|
| `NEXT_PUBLIC_API_URL`  | no       | Backend base URL, e.g. `http://localhost:5298`. If empty, the app uses *the host you opened the page on* + port `5298` (so it also works from a phone on the same Wi-Fi). |
| `NEXT_PUBLIC_TILE_URL` | no       | Your own map tile server, e.g. `http://localhost:8080/tiles/{z}/{x}/{y}.png`. Empty = OpenStreetMap. |

After changing `.env.local`, restart `npm run dev`.

---

## 2. Pages (routes)

| Route       | File                       | What                                                            |
|-------------|----------------------------|-----------------------------------------------------------------|
| `/`         | `src/app/page.jsx`         | Landing → Login → Sign up (three screens, one page)             |
| `/resident` | `src/app/resident/page.jsx`| Resident portal                                                 |
| `/visitor`  | `src/app/visitor/page.jsx` | Service provider (visitor) portal                               |

`src/app/layout.jsx` wraps everything with the global state provider and the toast container.
The route files are thin: they only check the login and render the real screen from `src/components`.

**Login is remembered.** After login the user is saved in the browser (`localStorage`, key `dailyvisitor_session`),
so a refresh does not log you out. Logout removes it. A user who opens `/resident` while logged in as a visitor
(or not logged in) is sent back to `/`.

---

## 3. Folder structure

```
smart-visitor-next/
├── public/                     Static files (served as-is)
├── src/
│   ├── app/                    ROUTES ONLY (Next.js App Router)
│   │   ├── layout.jsx            root layout: AppStateProvider + Toaster
│   │   ├── page.jsx              /  (landing / login / signup)
│   │   ├── resident/page.jsx     /resident
│   │   └── visitor/page.jsx      /visitor
│   │
│   ├── components/             UI, grouped by feature
│   │   ├── auth/                 LandingScreen, UnifiedLogin, UnifiedSignup, SignupLocationPicker
│   │   ├── layout/               DashboardShell (sidebar + top bar used by both portals)
│   │   ├── resident/             ResidentApp (tabs) + Home, Status, Schedule, Calendar, Profile,
│   │   │                         Notifications, RequestService, ServiceDetailScreen
│   │   ├── visitor/              VisitorApp (tabs) + Home, Schedule, Services, Map, Calendar,
│   │   │                         Notifications, Profile, LiveDeliveries, ResidentRecordDetail
│   │   ├── shared/               Used by both portals: EditProfile, WeekServices, DeliveryTrackingPanel
│   │   ├── map/                  LeafletMap, NavigationView (map components)
│   │   └── ui/                   shadcn/ui building blocks (button, dialog, card, tabs, ...) + common.jsx
│   │
│   ├── services/               ALL backend / network calls (axios)
│   │   ├── http.js               the ONE axios client (base URL, retry, error messages)
│   │   ├── authService.js        login, register
│   │   ├── shiftService.js       provider lookup + shifts (list, create, update, delete)
│   │   ├── residentService.js    find providers, create a service request
│   │   ├── communityService.js   requests, subscriptions, deliveries, notifications, alternates,
│   │   │                         out-of-station, nearby neighbours/providers, provider products
│   │   ├── profileService.js     read/save the full profile and the provider's shifts
│   │   ├── billingService.js     monthly attendance + bill of a subscription
│   │   ├── geocodingService.js   address search / reverse address (OpenStreetMap Nominatim)
│   │   └── routingService.js     driving route (OSRM)
│   │
│   ├── hooks/                  Reusable React hooks (they call the services)
│   │   ├── useCommunityData.js   loads + refreshes everything for the logged-in user (every 4 s)
│   │   ├── useFullProfile.js     loads the user's profile, `reload()` after an edit
│   │   ├── useBilling.js         attendance + bill for one subscription and month
│   │   └── useMobile.js          is the screen narrow?
│   │
│   ├── context/
│   │   └── AppState.jsx          global state: login, requests, alerts, notes (+ login saved in localStorage)
│   │
│   ├── utils/                  Plain helper functions (no React, no network)
│   │   ├── apiHelpers.js         pick(), readProviderId(), parseShiftDays()
│   │   ├── communityMappers.js   backend rows -> the shape the screens use
│   │   ├── deliveryTime.js       delivery phase / time formatting
│   │   ├── notificationOrder.js  notification sorting
│   │   └── map/                  geo.js (distance, ETA), leafletSetup.js (pin, bounds, tile cache), target.js
│   │
│   ├── config/
│   │   └── env.js                reads environment variables (API url, tile url)
│   ├── data/
│   │   └── mock.js               small default/mock objects
│   └── styles/                 Tailwind + theme (index.css imports the others)
│
├── .env.example                Copy to .env.local
├── jsconfig.json               Enables the `@/` import shortcut
├── next.config.mjs
├── postcss.config.mjs
└── package.json
```

**Imports:** use the `@/` shortcut instead of long `../../` paths. `@/` means `src/`:

```js
import { useAppState } from '@/context/AppState';
import { getNotifications } from '@/services/communityService';
```

---

## 4. How the app works

### 4.1 Overall idea

```
Sign up / Log in ──► role from database ──► /resident   or   /visitor
```

- **Resident** (Home, Activity, Schedule, Profile): requests a service, sees the visitor on the way, gets
  notifications, writes a note for the visitor, sets *Out of Station* days, sees the monthly bill.
- **Visitor / provider** (Home, Schedule, Services, Map, Profile): sees today's stops, accepts or rejects requests,
  navigates to the house, marks the delivery done, manages shifts, service radius and product prices.

### 4.2 Main flow (about 1 minute to try)

1. Sign up one **Resident** and one **Visitor** (the visitor chooses a service, radius, shifts and service days).
2. Resident → **Request Service** → choose service, days, time, products → the app lists matching visitors →
   send the request.
3. Visitor → **Home/Services** → **Accept** the request. The backend creates a *subscription*.
4. Visitor → **Navigate** on today's stop → the map opens → **Start demo trip** (or *My live GPS*).
5. When the ETA reaches **10 minutes**, the backend notifies the resident automatically (once per delivery per day).
6. Resident → bell icon → *Visitor arriving* → write a **note**. The visitor sees it read-only on the stop.
7. Resident goes out of town → **Schedule → Out of Station** → pause the service or choose an alternate
   (a neighbour or another provider).

### 4.3 Data refresh

There are no websockets. The screens poll the backend:

| What                              | Where                              | Every   |
|-----------------------------------|------------------------------------|---------|
| Notifications, subscriptions, deliveries, alternates, out-of-station | `hooks/useCommunityData.js` | 4 s  |
| Visitor requests / live data      | `components/visitor/VisitorApp.jsx`| 4 s / 30 s |
| Attendance + bill of a month      | `hooks/useBilling.js`              | 15 s    |

New notifications show as a toast; the first load never shows toasts.

### 4.4 Global state (`src/context/AppState.jsx`)

`useAppState()` gives any component: `role`, `sessionUser`, `ready`, `logout`, `serviceRequests`
(+ accept / reject), `visitorShifts`, `residentOos`, `arrivalAlerts`, `notes`.
`ready` becomes `true` after the saved login was read — wait for it before redirecting.

### 4.5 Map

- `components/map/LeafletMap.jsx` shows the map, `NavigationView.jsx` shows route, distance and ETA.
- The map is limited to **Pakistan** (`utils/map/leafletSetup.js`) and uses an SVG pin.
- Every tile you look at is saved in the browser (Cache Storage), so those areas work offline.
- Routes come from OSRM. If routing fails, a straight-line estimate is used.

---

## 5. How an API call travels

```
Component  ──►  Hook (optional)  ──►  services/xxxService.js  ──►  services/http.js (axios)  ──►  Backend
```

1. A **component** or **hook** calls a service function, e.g. `getNotifications(userId)`.
2. The **service** knows the URL and the data: `api('/api/notifications/user/5')`.
3. **`http.js`** sends it with axios. It adds the base URL, retries a failed **GET** once after 0.7 s
   (the backend may be restarting), sends writes only once, and turns every failure into a normal `Error`
   with a readable `message`.

So in a component you only write:

```js
try {
  const rows = await getNotifications(user.userId);
} catch (err) {
  toast.error(err.message);   // already readable: "Email already exists", "Backend se connection nahi ho saka ..."
}
```

### The `api()` helper

```js
import { api } from '@/services/http';

api('/api/things/5');                                        // GET
api('/api/things', { method: 'POST', data: { name: 'x' } }); // POST with a JSON body
api('/api/things/5/accept', { method: 'PUT', params: { status: 'ACTIVE' } }); // query string ?status=ACTIVE
```

It returns the response **data** directly. It accepts any normal axios request config.
`undefined` / `null` params are skipped automatically.

### Where the endpoints are

| Service file          | Endpoints (base: `NEXT_PUBLIC_API_URL`)                                                                 |
|-----------------------|----------------------------------------------------------------------------------------------------------|
| `authService`         | `POST /api/auth/login`, `POST /api/auth/register`                                                         |
| `shiftService`        | `GET /api/serviceprovider/user/{userId}`, `GET /api/shift/provider/{id}`, `POST/PUT/DELETE /api/shift`   |
| `residentService`     | `POST /api/residents/find-provider`, `POST /api/residents/service-request`                                |
| `communityService`    | `/api/servicerequest/*`, `/api/subscriptions/*`, `/api/attendance/*`, `/api/notifications/*`, `/api/alternates/*`, `/api/outofstation/*`, `/api/alternate-workflow/*`, `/api/serviceprovider/{id}/products` |
| `profileService`      | `GET/PUT /api/user/{id}/profile`                                                                          |
| `billingService`      | `GET /api/attendance/subscription/{id}`, `GET /api/payments/subscription/{id}`                           |
| `geocodingService`    | Nominatim `reverse` and `search` (OpenStreetMap, external)                                                |
| `routingService`      | OSRM `route/v1/driving` (external)                                                                        |

> `fetch()` is used in exactly **one** place on purpose: the map tile cache in `utils/map/leafletSetup.js`
> (it needs the raw `Response` object for Cache Storage). Everything else uses axios.

### Backend field names

The backend sometimes returns `ProviderId`, sometimes `providerId`, sometimes `provider_id`. Use
`pick(row, 'providerId', 'ProviderId', 'provider_id')` from `@/utils/apiHelpers` to read such a value safely.

---

## 6. How do I…?

### …add a new API call
1. Open the matching file in `src/services/` (or create a new `xxxService.js`).
2. Add one function:
   ```js
   // GET /api/user/{id}/profile
   export const getFullProfile = (userId) => api(`/api/user/${userId}/profile`);
   ```
3. Call it from a component or hook. Never call axios directly inside a component.

### …change the backend address
Edit `NEXT_PUBLIC_API_URL` in `.env.local` and restart `npm run dev`.

### …send a login token with every request
Open `src/services/http.js` → request interceptor → uncomment / add
`config.headers.Authorization = 'Bearer ' + token`. The login result already contains `token`
(saved in `sessionUser`). *(The current backend does not check tokens yet.)*

### …add a new page
Create `src/app/my-page/page.jsx` (the folder name is the URL, `/my-page`). Keep it thin — put the real UI
in `src/components/<feature>/`. If it needs login, copy the check from `src/app/resident/page.jsx`.

### …add a new tab to a portal
Open `components/resident/ResidentApp.jsx` or `components/visitor/VisitorApp.jsx`:
add an item to the tab list at the top (`id`, `label`, `icon`), a title in `TITLES`, and a `case` in the
`switch (activeTab)`. Create the screen in the same feature folder.

### …add a new reusable hook / helper
- Needs React state or effects → `src/hooks/useSomething.js`
- Plain function → `src/utils/something.js`

### …add a shadcn/ui component
Put it in `src/components/ui/` and import it with `@/components/ui/<name>`.

### …change colours / theme
`src/styles/theme.css` (design tokens) and `src/styles/index.css`. Portal accent colours (blue / teal) are in
`components/layout/DashboardShell.jsx`.

### …change the map tile server (offline map)
See "Offline map" below.

---

## 7. Offline map

1. **Built in:** every tile you have viewed is saved in the browser and shown again without internet.
2. **Complete offline Pakistan map:** run your own tile server (for example `tileserver-gl` with an MBTiles /
   PMTiles file made from `pakistan-latest.osm.pbf` by Geofabrik) and set
   `NEXT_PUBLIC_TILE_URL=http://localhost:8080/tiles/{z}/{x}/{y}.png`.
   Do **not** bulk-download tiles from `tile.openstreetmap.org` (their policy forbids it).
3. Still needs internet: road routing (OSRM), address search and the address text after tapping the map.
   Without internet the pin and the coordinates still work.

---

## 8. Backend (ASP.NET Core + MySQL)

This frontend talks to the companion `backend/` Web API (default `http://localhost:5298`).

1. Start MySQL and run `backend/FYP2_Complete_Setup.sql` in MySQL Workbench
   (**it drops and recreates the `FYP2` database**).
2. Set the connection string in `backend/appsettings.json` (or `ConnectionStrings__DefaultConnection`).
3. Run the backend with `dotnet run`.
4. Check `http://localhost:5298/api/health` → it must show `{"status":"ok"}`.
5. Start the frontend (`npm run dev`).

The backend returns a demo `session_active` token and does **not** implement JWT yet.
Profile endpoints: `GET /api/user/{id}/profile` and `PUT /api/user/{id}/profile`
(anything not sent stays as it was; a duplicate e-mail is refused).

---

## 9. Troubleshooting

| Problem | Fix |
|---------|-----|
| "Backend se connection nahi ho saka …" | Backend is not running, MySQL is off, or `NEXT_PUBLIC_API_URL` is wrong. Open `<API url>/api/health`. |
| Opening from a phone shows no data | Use your PC's LAN address (`http://192.168.x.x:3000`); leave `NEXT_PUBLIC_API_URL` empty so the same host with port 5298 is used, and allow port 5298 in the firewall. |
| Changed `.env.local` but nothing changed | Stop and restart `npm run dev` (env values are read at start). |
| Map is grey / no tiles | No internet and the area was never viewed before → see "Offline map". |
| Visitor not found by resident | The visitor needs shifts that cover **all** requested days and overlap the requested time, and the resident must be inside the visitor's service radius. |
| Warning "React 18 support is deprecated" | Harmless for now; the project still runs on React 18. |

---

## 10. Notes

- **Shifts / service days:** every shift has *Service days* (Mon–Sun). A resident's request is only matched with
  visitors who work on **all** requested days and whose shift overlaps the requested time.
- **No profile photos:** the person's initials are shown instead (`Initials` in `components/ui/common.jsx`).
- **Split delivery** was removed: *Out of Station → Neighbour* sends the whole delivery to one neighbour.
- UI components come from [shadcn/ui](https://ui.shadcn.com/) (MIT). See `ATTRIBUTIONS.md`.
