# Smart Visitor Management App

Current source paths aur feature walkthroughs ke liye [Project Notes Index](../Notes/00_Notes_Index.md) kholein. [Resident Tasks](src/app/resident/tasks/README.md) aur [Visitor Tasks](src/app/visitor/tasks/README.md) ki file-by-file guides bhi available hain.

Ye project residents ko daily service providers se connect karta hai. Misal ke taur par resident doodh, newspaper ya garbage collection ke liye request bhej sakta hai. Provider, jise app mein **Visitor** bhi kehte hain, request accept karta hai, apni deliveries dekhta hai aur visit ka status update karta hai. Resident delivery confirm kar sakta hai, schedule dekh sakta hai aur payment report kar sakta hai.

Browser mein **Next.js, React aur plain CSS** se screens banti hain. **Axios** frontend se ASP.NET Core API ko request bhejta hai. Backend **MySQL** mein records read aur save karta hai. Maps ke liye **Leaflet** use hota hai.

## Project chalana

Frontend ke liye Node.js **20.9 ya newer** chahiye. Backend ke liye **.NET 10 SDK** aur running MySQL 8 chahiye. Backend is frontend folder ka sibling project hai. Database setup [migrations notes](../Notes/06_Database_And_API_Notes.md) mein hai.

1. MySQL start karein aur backend ke `DefaultConnection` ko apne database se connect karein. Connection backend ke `appsettings.json` ya `ConnectionStrings__DefaultConnection` environment variable se set hoti hai.
2. Is frontend folder se pehle terminal mein backend start karein.

   ```powershell
   dotnet run --project ../backend/backend/fyp2.csproj
   ```

3. Doosre terminal mein isi frontend folder se ye commands chalayein.

   ```powershell
   npm.cmd ci
   npm.cmd run dev
   ```

4. Browser mein `http://localhost:3000` kholein. API aur database connection ke liye `http://localhost:3000/api/catalog/services` check karein. Login form se API check karne ke liye `http://localhost:3000/test` kholein.

Agar backend ka address default se alag hai, [.env.example](.env.example) ko `.env.local` mein copy karke `BACKEND_URL` set karein. Edit ke baad Next.js restart karein.

| Setting ya command | Kya karti hai |
| --- | --- |
| `BACKEND_URL` | ASP.NET server ka address. Default `http://127.0.0.1:5298` hai. |
| `NEXT_PUBLIC_TILE_URL` | Optional map tile server. Default OpenStreetMap hai. |
| `npm run dev` | Development server chalata hai. |
| `npm run build` | Production build banata hai aur compilation check karta hai. |
| `npm start` | Build ke baad production server chalata hai. |

## Folder structure

```text
smart-visitor-next/
├── src/
│   ├── app/
│   │   ├── page.jsx                  Landing, login aur signup ka entry point
│   │   ├── layout.jsx                Root layout, toast messages aur project clock
│   │   ├── globals.css               App-wide CSS imports
│   │   ├── auth/components/          Landing, login aur signup screens
│   │   ├── resident/
│   │   │   ├── page.jsx             Resident dashboard
│   │   │   ├── components/         Resident screens aur index.js
│   │   │   └── navigation/         Resident ke sidebar items aur page titles
│   │   ├── visitor/
│   │   │   ├── page.jsx             Provider dashboard
│   │   │   ├── components/         Provider screens aur index.js
│   │   │   └── navigation/         Visitor ke sidebar items aur page titles
│   │   └── test/                     Login API check ka form
│   ├── global/components/           Reusable components aur index.js
│   └── lib/                          Axios config, session aur shared utilities
├── next.config.mjs                   /api requests backend ko forward karta hai
└── package.json                      Dependencies aur npm commands
```

Har styled screen ya component ki JSX aur CSS uske apne folder mein saath hain. Misal ke taur par [login ka JSX](src/app/auth/components/login/UnifiedLogin.jsx) form ka layout aur behavior rakhta hai aur [login ki CSS](src/app/auth/components/login/UnifiedLogin.css) uska design rakhti hai. App-wide fonts, reset, theme aur effects [globals.css](src/app/globals.css) se load hote hain.

Har group ka `index.js` uske components export karta hai. Resident page apne [index.js](src/app/resident/components/index.js) se resident components aur [global index.js](src/global/components/index.js) se shared components import karta hai. [Visitor](src/app/visitor/components/index.js) aur [auth](src/app/auth/components/index.js) ke bhi apne indexes hain.

```js
// src/app/resident/page.jsx
import { ResidentHome, ResidentSchedule } from './components';
import { DashboardShell } from '@/global/components';
```

Naya resident component banane ke liye `resident/components/` mein uska folder banayein, JSX aur CSS saath rakhein, aur `resident/components/index.js` mein uska named export add karein. Parent page phir usi `./components` import se component le sakta hai.

| URL | Entry file | Kya open hota hai |
| --- | --- | --- |
| `/` | [src/app/page.jsx](src/app/page.jsx) | Landing screen. Login aur signup isi URL par switch hote hain. |
| `/resident` | [src/app/resident/page.jsx](src/app/resident/page.jsx) | Resident dashboard. Home, Activity, Schedule, Profile aur Notifications yahan se open hoti hain. |
| `/visitor` | [src/app/visitor/page.jsx](src/app/visitor/page.jsx) | Provider dashboard. Home, Activity, Schedule, Map, Profile aur Notifications yahan se open hoti hain. |
| `/test` | [src/app/test/page.jsx](src/app/test/page.jsx) | Login request bhej kar response check karne ka form. |

### `src/app/auth` mein kya hai

| Folder | Kaam |
| --- | --- |
| [LandingScreen](src/app/auth/components/LandingScreen) | **Log In** aur **Create Account** ke buttons dikhata hai. |
| [login](src/app/auth/components/login) | Email/password leta hai, `logIn()` chalata hai aur API ka error form par dikhata hai. |
| [signup](src/app/auth/components/signup) | Personal information, address aur role leta hai. Visitor ke liye service, products, prices, radius aur shifts bhi leta hai. |

### `src/app/resident` mein kya hai

| Folder | Kaam |
| --- | --- |
| [ResidentHome](src/app/resident/components/ResidentHome), [ResidentHomeDays](src/app/resident/components/ResidentHomeDays), [ResidentHomeDeliveries](src/app/resident/components/ResidentHomeDeliveries) | Home screen, date select karna aur us din ki deliveries dikhana. |
| [ResidentDeliveryCard](src/app/resident/components/ResidentDeliveryCard), [DeliveryInstruction](src/app/resident/components/DeliveryInstruction), [ResidentVisitorDrawer](src/app/resident/components/ResidentVisitorDrawer) | Delivery status, instructions aur provider ki details. |
| [RequestService](src/app/resident/components/RequestService) | Service form se provider search, selection, booking summary aur request submit tak ka flow. |
| [ServiceDetailScreen](src/app/resident/components/ServiceDetailScreen), [ServiceDayEditor](src/app/resident/components/ServiceDayEditor), [ServiceProductPicker](src/app/resident/components/ServiceProductPicker) | Ek subscription ki details, attendance, bill aur kisi service date ki quantity ya pause request. |
| [ResidentSchedule](src/app/resident/components/ResidentSchedule) | `ResidentSchedule.jsx` My Schedule ka calendar dikhati hai. `OutOfStation.jsx` mein dates, delivery decisions, neighbour selection aur save/cancel ka flow hai. Dono ki CSS [resident/page.css](src/app/resident/page.css) mein hai. |
| [ResidentActivity](src/app/resident/components/ResidentActivity), [ResidentNotifications](src/app/resident/components/ResidentNotifications), [ArrivalAlertCard](src/app/resident/components/ArrivalAlertCard) | Delivery history, notifications aur arrival confirm karne ka action. |
| [ResidentProfile](src/app/resident/components/ResidentProfile) | Profile aur neighbours ki list. Yahan se profile edit ya neighbour invite kar sakte hain. |

### `src/app/visitor` mein kya hai

| Folder | Kaam |
| --- | --- |
| [VisitorHome](src/app/visitor/components/VisitorHome) | Daily assignments, date selection aur delivery start karne ke actions. |
| [VisitorMap](src/app/visitor/components/VisitorMap), [NavigationView](src/app/visitor/components/NavigationView), [LeafletMap](src/app/visitor/components/LeafletMap) | Stops, map pins, route, live GPS ya demo mode aur arrival action. |
| [VisitorSchedule](src/app/visitor/components/VisitorSchedule), [VisitorOutOfStationCalendar](src/app/visitor/components/VisitorOutOfStationCalendar), [CoworkerPicker](src/app/visitor/components/CoworkerPicker) | Clients, shifts, schedule aur Out of Station par coworker selection. |
| [VisitorNotifications](src/app/visitor/components/VisitorNotifications), [ServiceDayResponse](src/app/visitor/components/ServiceDayResponse) | Service requests, invitations aur date-specific adjustment requests dikhate hain. |
| [ResidentRecordDetail](src/app/visitor/components/ResidentRecordDetail) | Provider ko client ki subscription, attendance aur payment details dikhata hai. |
| [VisitorProfile](src/app/visitor/components/VisitorProfile) | Provider profile, service radius aur coworkers. Shifts aur prices shared profile editor se update hote hain. |

### `src/global` mein kya hai

- [DashboardPage](src/global/components/DashboardPage) dono dashboards ke liye profile, subscriptions, deliveries, notifications, alternates aur coverage data load karta hai. Iske handlers shared actions bhi handle karte hain. Browser tab visible ho to dashboard aam tor par har chaar seconds mein data refresh karta hai.
- [DashboardShell](src/global/components/DashboardShell) dono dashboards ka sidebar, header aur navigation layout hai. [MonthServices](src/global/components/MonthServices) aur [DeliveryActivity](src/global/components/DeliveryActivity) schedule aur delivery history dikhate hain.
- [EditProfile](src/global/components/EditProfile) dono roles ki profile update karta hai. [LocationPicker](src/global/components/LocationPicker) signup aur profile edit mein address search ya map pin ke liye use hota hai.
- [NotificationLayout](src/global/components/NotificationLayout), invitation cards, [AlternateRadiusSearch](src/global/components/AlternateRadiusSearch) aur [CoverageRequestCard](src/global/components/CoverageRequestCard) reusable notification aur alternate UI rakhte hain.
- [SubscriptionPayments](src/global/components/SubscriptionPayments) outstanding balance, payment request, payment report aur provider confirmation dikhata hai.
- [button](src/global/components/button), [input](src/global/components/input), [dialog](src/global/components/dialog), [drawer](src/global/components/drawer), [calendar](src/global/components/calendar), [tabs](src/global/components/tabs) aur [sonner](src/global/components/sonner) shared UI hain. [common](src/global/components/common) mein card, badge aur profile initials jaise components hain.

### `src/lib` mein kya hai

| File | Kaam |
| --- | --- |
| [axios.js](src/lib/axios.js) | Axios client. `/api` base URL, response data aur API error messages handle karta hai. |
| [session.js](src/lib/session.js), [usePortalAccess.js](src/lib/usePortalAccess.js) | Browser session save, read aur clear karte hain. Dashboard expected role check karta hai. |
| [apiHelpers.js](src/lib/apiHelpers.js), [communityMappers.js](src/lib/communityMappers.js) | API data ko screen ke format mein badalte hain. Pricing changes, attendance aur billing ki formatting bhi yahin hai. |
| [communityNotifications.js](src/lib/communityNotifications.js), [serviceDayChanges.js](src/lib/serviceDayChanges.js) | Notifications group karte hain aur accepted delivery adjustments samajhne mein help karte hain. |
| [deliveryTime.js](src/lib/deliveryTime.js), [deliveryOrder.js](src/lib/deliveryOrder.js) | Delivery ka time window, status aur stops ka order calculate karte hain. |
| [projectClock.js](src/lib/projectClock.js), [useProjectClock.js](src/lib/useProjectClock.js) | App ke project time, date aur clock-related React hooks handle karte hain. |
| [geo.js](src/lib/geo.js), [target.js](src/lib/target.js), [leafletSetup.js](src/lib/leafletSetup.js), [env.js](src/lib/env.js) | Coordinates, map destinations, tile source aur tile cache. |
| [classNames.js](src/lib/classNames.js), [mock.js](src/lib/mock.js) | CSS classes combine karna aur kuch schedule/attendance views ke fallback demo records. |

## API call kaise chalti hai

1. User form submit karta hai. Misal ke taur par **Log In** se [UnifiedLogin.jsx](src/app/auth/components/login/UnifiedLogin.jsx) ka `logIn()` handler chalta hai.
2. Handler input check karta hai aur Axios se request bhejta hai.

   ```js
   import axios from '@/lib/axios';

   const user = await axios.post('/auth/login', {
     email: email.trim(),
     password,
   });
   ```

3. Shared Axios client `/api` add karta hai. Browser `POST /api/auth/login` bhejta hai. [next.config.mjs](next.config.mjs) is request ko ASP.NET server par forward karta hai.
4. Backend request process karke JSON return karta hai. Shared Axios client response ka data nikalta hai aur field names ko JavaScript ke format mein laata hai. Login success par page session save karta hai. Error aaye to form message dikhata hai.

Axios calls screen ke submit ya load handlers mein rakhi hain. `get()` data read karta hai, `post()` request ya action send karta hai, `put()` update karta hai aur `delete()` record remove karta hai. `@` import mein `src/` ko refer karta hai.

## Main flows

1. **Signup aur login.** [UnifiedSignup.jsx](src/app/auth/components/signup/UnifiedSignup.jsx) `/auth/register` call karta hai. Visitor signup mein account ke baad shifts aur prices save hote hain. Login ya signup success ke baad [root page](src/app/page.jsx) resident ko `/resident` aur provider ko `/visitor` bhejta hai.
2. **Service booking.** Resident service, start date, delivery days, time aur products select karta hai. [RequestService.jsx](src/app/resident/components/RequestService/RequestService.jsx) har schedule group ke liye `/serviceprovider/find-provider` call karta hai. App un providers ko dikhata hai jo sab selected groups match karein. Provider select karne ke baad `/servicerequest/create` request save karti hai.
3. **Accept ya decline.** [Visitor dashboard](src/app/visitor/page.jsx) pending requests load karta hai. Provider ka decision backend ko jata hai. Accept hone par backend subscription bana kar resident ke liye notification save karta hai.
4. **Delivery aur attendance.** Provider delivery window mein navigate kar sakta hai. Trip start, near alert aur arrival ke actions backend ko update karte hain. Resident arrival dekh kar delivery confirm kar sakta hai. Dashboard naye status apne refresh mein dikhata hai.
5. **Schedule change aur Out of Station.** Resident kisi service day ki quantity ya pause ke liye request bhej sakta hai. Provider accept ya decline kar sakta hai. Out of Station mein role aur delivery ke hisaab se skip ya alternate coverage choose ki ja sakti hai. Resident neighbour invite karta hai aur provider coworker invite karta hai.
6. **Billing aur payments.** Subscription ki attendance aur monthly bill details screens par aate hain. Provider payment request bhejta hai, resident payment report karta hai aur provider receipt confirm ya reject karta hai. Ye actions [SubscriptionPayments.jsx](src/global/components/SubscriptionPayments/SubscriptionPayments.jsx) mein milte hain.

## State, clock aur maps

- **Local state.** `useState` form values, selected date, open tab aur loading UI yaad rakhta hai. Parent se child component tak data aur actions props mein jaate hain.
- **Browser session.** `sessionStorage` mein `dailyvisitor_session` key par user ki session details save hoti hain. Same tab refresh karne par app session read karta hai. Logout par session clear hoti hai. Deliveries, requests aur payments ki records backend par rehti hain.
- **Project Clock.** [ProjectClockSync](src/global/components/ProjectClockSync) backend se project time laata hai. Delivery aur schedule rules Pakistan time ke hisaab se check hote hain. [ProjectClockControl](src/global/components/ProjectClockControl) localhost setup mein project clock edit karne deta hai.
- **Maps.** Leaflet map dikhata hai. Nominatim address search aur pin se address lookup karta hai. OSRM route calculate karta hai. Live GPS ke liye browser location permission chahiye. Browser jis tile ko pehle cache kar chuka ho, woh offline bhi available ho sakti hai. Apna tile server set karna ho to `NEXT_PUBLIC_TILE_URL` use karein.

## Companion backend

Backend ka entry point [fyp2.csproj](../backend/backend/fyp2.csproj) hai. [Program.cs](../backend/backend/Program.cs) app configuration, MySQL connection aur API controllers ko set up karta hai.

| Backend folder | Kaam |
| --- | --- |
| [Controllers](../backend/backend/Controllers) | API requests receive karte hain. Misal ke taur par `AuthController` login/signup, `ServiceRequestController` booking, `AttendanceController` visits aur `PaymentController` payment actions handle karte hain. |
| [Models](../backend/backend/Models) | User, provider, shift, subscription, attendance aur payment records ki structure. |
| [Data](../backend/backend/Data) | Entity Framework database context aur project clock ki backend logic. |
| [database](../backend/backend/database) | MySQL schema aur default service/product catalog. |

**Fresh MySQL 8 database setup ke liye** [schema script](../backend/backend/database/01_schema_all_tables.sql) chalayein. Yeh tamam tables aur default service/product catalog banati hai.

## Kahan se code parhna shuru karein

1. [Login JSX](src/app/auth/components/login/UnifiedLogin.jsx) mein email input ka `onChange`, form ka `onSubmit` aur `logIn()` follow karein.
2. [Login CSS](src/app/auth/components/login/UnifiedLogin.css) mein submit button ka color dhoondhein aur browser mein change dekhein.
3. [Root page](src/app/page.jsx) mein `openDashboard()` dekhein. Phir [resident page](src/app/resident/page.jsx) ya [visitor page](src/app/visitor/page.jsx) ka `renderScreen()` follow karein.
4. [Booking screen](src/app/resident/components/RequestService/RequestService.jsx) mein `findMatchingProviders()` aur `sendBooking()` dekhein. Yahan se samajh aata hai ke form data backend tak kaise jata hai.

| Problem | Pehle kya check karein |
| --- | --- |
| API ya login error | Backend terminal, MySQL connection, `BACKEND_URL` aur `/api/catalog/services`. |
| Provider search mein koi result nahi | Service, products, radius aur har selected day ki shift ka time check karein. |
| Map grey hai | Internet ya tile server check karein. Offline tiles tabhi dikhti hain jab woh browser cache mein hon. |
| GPS location nahi mil rahi | Browser location permission aur site ki location settings check karein. |

Shared UI aur assets ke credits [ATTRIBUTIONS.md](ATTRIBUTIONS.md) mein hain.

