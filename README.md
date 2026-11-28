# Smart Visitor Management App (Next.js, desktop)

Next.js 14 (App Router) + React 18 + Tailwind CSS v4. Desktop layout with a sidebar for both portals.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # production
```

The map shows **Pakistan only** and keeps a copy of every map tile you have looked at, so those areas still show without internet (see *Offline map* below). Road routes come from the public OSRM server (no API keys). If routing can't be reached, the map still works and falls back to a straight-line distance/time estimate.

## Pages

| Route       | What                                   |
|-------------|----------------------------------------|
| `/`         | Landing, login and sign up (3 separate screens) |
| `/resident` | Resident portal                        |
| `/visitor`  | Service provider (visitor) portal      |

Refreshing `/resident` or `/visitor` sends you back to login — all data is mock and lives in memory (`src/components/providers/AppState.tsx`).

## Try the new flow (about 1 minute)

1. Log in as **Resident** → *Schedule → Out of Station* ]→ pick **today** → set *Milk Delivery* to **Neighbour** → choose a neighbour → *Send request* → *Submit*. Logout.
2. Log in as **Visitor** → *Home*. The current stop shows "deliver to neighbour". Click **Navigate** → real map opens → **Start demo trip**.
3. When the ETA reaches **10 minutes**, the resident is notified automatically.
4. Logout, log in as **Resident** → bell icon → *Visitor arriving* → write a **note** → *Send note*.
5. Logout, log in as **Visitor** → the note shows on the stop and on the map panel, read-only.

*My live GPS* mode in the map uses your browser's real location instead of the demo trip.

## What changed from the Vite version

- Vite → Next.js App Router (`src/app`), shared state moved into a provider in the root layout.
- Phone frame → desktop shell (sidebar + top bar), centred dialogs instead of bottom sheets, multi-column lists.
- **Split delivery removed.** Out-of-station "Neighbour" now sends the whole delivery to one neighbour (confirm step instead of the full/split chooser). The per-product quantity picker existed only for splitting, so it is gone too.
- Navigate buttons and the Map tab open a real Leaflet / OpenStreetMap map with a road route, distance and ETA.
- 10-minute arrival alert → resident notification with an optional note that the visitor can only read.
- Mock data: Dr. Moiz's 07:00 stop is now an upcoming stop (it was "completed") so the flow above can be shown end to end.

`next.config.mjs` skips type/lint checks during `next build` because the original UI code was never type-checked against real React types.


## Backend integration (ASP.NET Core + MySQL)

This frontend is configured to call the companion `backend/` ASP.NET Core Web API.
The API base URL defaults to `http://localhost:5298`; override it in `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5298
```

Start MySQL and run `backend/FYP2_Complete_Setup.sql` in MySQL Workbench (note: this script drops and recreates the FYP2 database). Set the backend connection string in `backend/appsettings.json` or through `ConnectionStrings__DefaultConnection`, then run the backend with `dotnet run`. Start the frontend with `npm install` and `npm run dev`.

Login and registration now use `/api/auth/login` and `/api/auth/register`. Provider registration also creates shift rows through `/api/shift`. The backend returns a demo `session_active` token and currently does not implement JWT authentication. Other dashboard sections still contain prototype/mock data and need endpoint-by-endpoint wiring before the whole dashboard can be considered fully database-backed.


## Sign-in screens (one file each)

| File | What |
|------|------|
| `src/components/auth/LandingScreen.tsx` | The first screen: logo, **Log In** and **Create Account** |
| `src/components/auth/UnifiedLogin.tsx` | Login for residents **and** visitors (the database decides the role) |
| `src/components/auth/UnifiedSignup.tsx` | Sign-up for residents **and** visitors |
| `src/app/page.tsx` | Switches between the three screens and opens `/resident` or `/visitor` |

### Visitor sign-up: service days
Every shift (time slot) now has **Service days** (Mon-Sun). They are saved in `Shift.days`, and a resident's request is only matched with visitors who work on **all** the requested days and whose shift overlaps the requested time. Quick buttons: *Every day*, *Mon-Fri*, *Weekend*.

> Bug fixed on the way: the backend returns `ProviderId` / `ShiftId` / `StartTime` ... (capital first letter) for the provider and shift endpoints, but the frontend only looked for `providerId` / `provider_id`. The provider id was therefore never found and **no shifts were saved at sign-up** - a visitor without shifts can never be found by a resident. `readProviderId()` and `pick()` in `src/lib/api.ts` now read any spelling.

## Edit profile (resident and visitor)
Profile tab -> **Edit Profile** (`src/components/shared/EditProfile.tsx`). You can change name, email, phone, gender, password (optional) and the **location** (map). Visitors can also change the service radius and their shifts (name, time, days; add / remove shifts). The service type itself cannot be changed.
Backend: `GET /api/user/{id}/profile` (reads everything) and `PUT /api/user/{id}/profile` (saves; anything not sent stays as it was; duplicate e-mail is refused).

## Map
- `src/components/map/leafletSetup.ts` holds the shared map settings: the **SVG map pin** (Leaflet's own marker used image files that Next.js could not find, which is why the pin looked broken), the **Pakistan bounds** and the **offline tile cache**.
- The map cannot be moved or zoomed outside Pakistan.

### Offline map
Fully offline maps are possible, but the map pictures (tiles) must come from somewhere that is on your side:
1. **Already built in:** every tile you have viewed is saved in the browser (Cache Storage) and is shown again without internet. Only the places viewed before are available.
2. **Complete offline Pakistan map (recommended for a demo without internet):** put Pakistan's tiles on your own computer / server and point the app to them with `NEXT_PUBLIC_TILE_URL` in `.env.local`, for example `NEXT_PUBLIC_TILE_URL=http://localhost:8080/tiles/{z}/{x}/{y}.png`.
   - Get an OpenStreetMap extract of Pakistan (e.g. `pakistan-latest.osm.pbf` from Geofabrik) and serve it with a tile server such as `tileserver-gl` / `openmaptiles` (MBTiles), or as PMTiles.
   - Do **not** bulk-download tiles from `tile.openstreetmap.org`: their usage policy forbids it.
   - Pakistan zoom 5-14 is roughly a few GB as raster tiles (vector MBTiles is much smaller).
3. Things that still need internet: road routing (OSRM), the address search box and the automatic address text when you tap the map. Without internet the pin and the coordinates still work.

## Images
The app no longer uses pictures of people (profile photos). Everywhere a photo was shown, the person's **initials** are shown instead (`Initials` in `src/components/ui/common.tsx`). The `user_image` column was removed from the backend.
