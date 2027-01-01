# Visitor Tasks Notes

Provider account se Home kholein aur dashboard title par click karein. [Visitor page](../page.jsx) `tasks` screen select karti hai. [VisitorTasks.jsx](VisitorTasks.jsx) teen task components mount karti hai.

## Har file ka kaam

| File | Button ya UI | Backend aur MySQL |
| --- | --- | --- |
| [VisitorTasks.jsx](VisitorTasks.jsx) | Visitor Tasks ka parent. Visitor user ID, active clients, Simple Ad state aur dashboard refresh pass karta hai. **Back to Home** view change karta hai. | Direct database write nahi hai. Data parent page aur [DashboardPage](../../../global/components/DashboardPage/DashboardPage.jsx) ke through aata hai. |
| [simple add.jsx](<simple add.jsx>) | **simple add** pehli click par ad run karta hai aur active ad par dobara click usay stop karta hai. `useSimpleAd` saved state load karta hai. | `GET` / `PUT /api/simple-ad/{providerUserId}` → [SimpleAdvertisementController.cs](../../../../../backend/backend/Controllers/SimpleAdvertisementController.cs). `ServiceProvider.simple_ad_active` update hota hai. `Address`, `ProviderPrice` aur `Product` read hote hain. `Notification` mein `SIMPLE_AD` add ya remove hoti hai. |
| [splitserviceVisi.jsx](splitserviceVisi.jsx) | **Split Service** visitor ko apne active client's scheduled delivery aur us resident ke do linked neighbours select karne deta hai. Shared form resident side jaisa hai. | `POST /api/split-service` aur `POST /api/split-service/{id}/respond` → [SplitServiceController.cs](../../../../../backend/backend/Controllers/SplitServiceController.cs). `SplitService` state aur approval records, `OutOfStation` original delivery pause, `Notification` responses. |
| [ADDbyPackage.jsx](ADDbyPackage.jsx) | **ADDbyPackage** package chooser kholta aur band karta hai. **Buy** separate action hai. Package mein searches baki hon to main button ad pause/resume karta hai. Usage bar aur charges yahin dikhte hain. | `GET /api/advertisement-packages`, `POST /api/advertisement-packages/purchase`, `PUT /api/advertisement-packages/{purchaseId}/active` → [AdvertisementPackageController.cs](../../../../../backend/backend/Controllers/AdvertisementPackageController.cs). `AdvertisementPackagePurchase` charge, quota, radius aur active flag rakhti hai. `AdvertisementImpression` qualified search log rakhti hai. |
| [ADDbyPackage.css](ADDbyPackage.css) | Package cards, table, progress bar aur responsive layout. | CSS. Click logic JSX mein hai. |

## Button behavior

1. **simple add** provider ke service radius mein resident notifications create karti hai. Stop purani active ads ki notifications hata deta hai.
2. **Split Service** button sirf form kholta ya band karta hai. **Send Split Request** data save karta hai. Dono neighbours approve karein to visitor Notifications se **Accept** karke dono addresses Schedule mein laata hai. Rejection delivery ko skip karti hai.
3. **ADDbyPackage** ka Buy action price ko visitor account charge ke taur par record karta hai. Pause/resume existing quota use karta hai. Search limit poori hote hi active flag false ho jata hai. Purane browser session par package access ke liye dobara sign in karein.

[Resident Tasks Notes](../../resident/tasks/README.md) · [Project Notes Index](../../../../../Notes/00_Notes_Index.md) · [Ads aur search ka code flow](../../../../../Notes/03_Ads_Search_Ratings_Notes.md)
