# Resident Tasks Notes

Resident account se Home kholein aur dashboard title par click karein. [Resident page](../page.jsx) `tasks` screen select karti hai. [ResidentTasks.jsx](ResidentTasks.jsx) cards ko mount karti hai. **Back to Home** screen change karta hai.

## Har file ka kaam

| File | Button ya UI | Backend aur MySQL |
| --- | --- | --- |
| [ResidentTasks.jsx](ResidentTasks.jsx) | Tasks container. Resident ID, subscriptions, neighbours, task state aur refresh callbacks child cards ko deta hai. | Direct API call nahi hai. Parent [Resident page](../page.jsx) aur [DashboardPage](../../../global/components/DashboardPage/DashboardPage.jsx) profile, `Subscription`, `Alternate` aur `Notification` read karte hain. |
| [ResidentTaskCard.jsx](ResidentTaskCard.jsx) | Shared card, toggle button aur expandable details. Parent `applied` aur `onToggle` control karta hai. | Presentation component. Persistent kaam feature ki file se hota hai. |
| [SpecificRating.jsx](SpecificRating.jsx) | **Apply Specific Rating** se eligible delivery ka rating action enable hota hai. **End Specific Rating** us action ko hide karta hai. Isi file mein stars, review aur submit form hain. | `POST /api/specificRating` → [SpecificRatingController.cs](../../../../../backend/backend/Controllers/SpecificRatingController.cs). `Subscription` aur `Attendance` validate hoti hain. `SpecificRating` mein row save hoti hai aur `ServiceProvider.rating` refresh hoti hai. |
| [SpecificRating.css](SpecificRating.css) | Rating form, shared resident task card aur next-day milk recipient inputs ki styling. | CSS. Backend write nahi hai. |
| [ratingadd.jsx](ratingadd.jsx) | **ratingadd** se top-rated visitor ad notifications publish hoti hain. Dobara click se is ad type ki notifications stop hoti hain. | `POST` / `DELETE /api/ratingadvertisement/top-rated-visitor` → [RatingAdvertisementController.cs](../../../../../backend/backend/Controllers/RatingAdvertisementController.cs). Ratings aur location read, `Notification` mein `TOP_RATED_VISITOR` rows add ya remove hoti hain. |
| [RecommendationTask.jsx](RecommendationTask.jsx) | **Apply Recommendation** form kholta hai aur **End Recommendation** usay band karta hai. [RecommendVisitor.jsx](../home/RecommendVisitor.jsx) visitor aur receiving neighbour select karti hai. | `GET /api/recommendations/providers/{residentId}` aur `POST /api/recommendations` → [RecommendationController.cs](../../../../../backend/backend/Controllers/RecommendationController.cs). `Alternate`, `ServiceProvider` aur ratings read hoti hain. `Recommendation` aur `Notification` save hoti hain. |
| [splitserviceRes.jsx](splitserviceRes.jsx) | Resident ka **Split Service** entry point. Shared [SplitServiceTask.jsx](../../../global/components/SplitService/SplitServiceTask.jsx) service, date aur do neighbours leta hai. | `GET /api/split-service/options/{subscriptionId}`, `POST /api/split-service` → [SplitServiceController.cs](../../../../../backend/backend/Controllers/SplitServiceController.cs). `SplitService`, `OutOfStation` aur `Notification` save hoti hain. `Subscription`, `Alternate`, `User` aur `Address` validate hoti hain. |
| [takeserForNeighbour.jsx](takeserForNeighbour.jsx) | **takeserForNeighbour** se kal ki extra milk form khulti hai. **Myself** ya **Relative** select hota hai. Milk items aur quantity [ExtraServiceRequest.jsx](../schedule/ExtraServiceRequest.jsx) mein select hoti hain. | `POST /api/extra-service-requests/next-day-milk` → [ExtraServiceRequestController.cs](../../../../../backend/backend/Controllers/ExtraServiceRequestController.cs). `ExtraServiceRequest` mein recipient, address, items aur total, `Notification` mein visitor alert save hota hai. Prices `Product` aur `ProviderPrice` se aati hain. |

## Viva aur testing points

- **Specific Rating** ka Apply/End state [Resident page](../page.jsx) browser ke `localStorage` mein rakhti hai. Actual ratings database mein rehti hain. Milk mein time, quality, quantity aur behaviour hain. Newspaper mein time, quality aur behaviour. Garbage mein time aur behaviour. Backend ek subscription aur date par duplicate rating reject karta hai.
- **Neighbour Recommendation** ka toggle form ki visibility control karta hai. Jo recommendation pehle send ho chuki ho, recipient usay apni Notifications mein dekh sakta hai. **Read**, **dismiss** aur **book** alag actions hain.
- **Split Service** mein do different connected residents choose karein. Dono ke approvals ke baad visitor ka approval required hai. **takeserForNeighbour** mein ek recipient hota hai aur sirf visitor extra order approve karta hai.
- UI-only task ko dobara click karne se panel band hota hai. Request ya rating tab save hoti hai jab form submit karein. `ratingadd` click seedha backend ad action chalati hai.

[Visitor Tasks Notes](../../visitor/tasks/README.md) · [Project Notes Index](../../../../../Notes/00_Notes_Index.md) · [Demo aur test cases](../../../../../Notes/07_Demo_And_Troubleshooting_Notes.md)
