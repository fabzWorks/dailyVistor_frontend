'use client';

import { projectNow } from '@/lib/projectClock';
import { useCallback, useState } from 'react';
import { CalendarDays, Clock, Home, PlusCircle, UserCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { ResidentHome } from './home/ResidentHome';
import { ServiceDetailScreen } from './home/ResidentServiceDetail';
import { ResidentActivity } from './activity/ResidentActivity';
import { ResidentSchedule } from './schedule/ResidentSchedule';
import { ResidentProfile } from './profile/ResidentProfile';
import { ResidentNotifications } from './notification/ResidentNotifications';
import { RequestService } from './request-service/RequestService';
import SpecificRating from './tasks/SpecificRating';
import { ResidentTasks } from './tasks/ResidentTasks';
import { OutOfStationScreen, useResidentOutOfStation } from './schedule/out-of-station/OutOfStation';
import { deliveryPhase } from '@/lib/deliveryTime';
import { DashboardShell, DashboardPage } from '@/global/components';

import { subscriptionToUi, alternateToResident } from '@/lib/communityMappers';
import { usePortalAccess } from '@/lib/usePortalAccess';
import './page.css';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'status', label: 'Activity', icon: Clock },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
];

const TITLES = {
  home: 'Home',
  status: 'Activity',
  schedule: 'My Schedule',
  'out-of-station': 'Out of Station',
  profile: 'Profile',
  notifications: 'Notifications',
  detail: 'Service details',
  request: 'Request a service',
  rating: 'Rating',
  tasks: 'Tasks',
};

export default function ResidentPage() {
  const { canAccess, sessionUser, onUserChange, onLogout } = usePortalAccess('resident');
  if (!canAccess) {
    return null;
  }

  // Child props go to DashboardPage (src/global/components/DashboardPage/DashboardPage.jsx).
  return <DashboardPage Screen={ResidentApp} sessionUser={sessionUser} onUserChange={onUserChange} onLogout={onLogout} />;
}

// Parent props come from DashboardPage (src/global/components/DashboardPage/DashboardPage.jsx).
const ResidentApp = ({ sessionUser, community, profile, onProfileChange, onUserChange, onLogout }) => {
  const [activeTab, setActiveTab] = useState('home');
  const [showRequestFlow, setShowRequestFlow] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [ratingDelivery, setRatingDelivery] = useState(null);
  const [specificRatingApplied, setSpecificRatingApplied] = useState(() => {
    try { return typeof window !== 'undefined' && window.localStorage.getItem('resident-specific-rating-applied') === '1'; }
    catch { return false; }
  });
  const [advertisement, setAdvertisement] = useState(() => {
    try {
      if (typeof window === 'undefined') return null;
      const saved = window.localStorage.getItem('resident-addrating-applied');
      return saved === '1' ? {} : JSON.parse(saved);
    } catch {
      return null;
    }
  });
  const [recommendationApplied, setRecommendationApplied] = useState(() => {
    try { return typeof window !== 'undefined' && window.localStorage.getItem('resident-recommendation-applied') === '1'; }
    catch { return false; }
  });
  const [selectedServiceType, setSelectedServiceType] = useState(null);
  const [recommendedVisitor, setRecommendedVisitor] = useState(null);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState(null);
  const [openProfileAlternates, setOpenProfileAlternates] = useState(false);
  const [residentOos, setResidentOos] = useState({ active: false, selectedDates: [], serviceDecisions: [] });
  const { saveResidentOos, cancelResidentOos } = useResidentOutOfStation(community, setResidentOos);

  const alternateRequests = community.alternateInvitations
    .filter((i) => i.inviteeId === sessionUser?.userId && i.status === 'PENDING')
    .map((i) => ({
      id: String(i.invitationId),
      name: i.requesterName,
      address: i.requesterLocation,
      createdAt: i.createdAt,
    }));

  const now = projectNow();
  const liveArrivals = community.deliveries.filter((d) =>
    ['on_the_way', 'arrived'].includes(deliveryPhase(d, now)));
  const liveSubscriptions = community.subscriptions.map(subscriptionToUi);
  const selectedSubscription = liveSubscriptions.find((subscription) => subscription.id === selectedSubscriptionId);
  let screen = activeTab;
  if (showNotifications) screen = 'notifications';
  else if (ratingDelivery) screen = 'rating';
  else if (selectedSubscription) screen = 'detail';
  else if (showRequestFlow) screen = 'request';

  const liveNeighbours = community.alternates.map(alternateToResident);
  const unreadCount = community.unreadCount + alternateRequests.length + liveArrivals.length + community.pendingCoverageCount;

  function selectTab(tabId) {
    setShowNotifications(false);
    setRatingDelivery(null);
    setShowRequestFlow(false);
    setSelectedSubscriptionId(null);
    setActiveTab(tabId);
  }

  function openNotifications() {
    setShowRequestFlow(false);
    setSelectedSubscriptionId(null);
    setShowNotifications(true);
  }

  function openOutOfStationCalendar() {
    setActiveTab('out-of-station');
  }

  function viewSubscription(subscription) {
    setSelectedSubscriptionId(subscription.id);
  }

  function openRating(delivery) {
    setShowNotifications(false);
    setRatingDelivery(delivery);
  }

  function applySpecificRating(enabled) {
    try {
      if (enabled) window.localStorage.setItem('resident-specific-rating-applied', '1');
      else window.localStorage.removeItem('resident-specific-rating-applied');
    } catch {}
    setSpecificRatingApplied(enabled);
    if (enabled) {
      toast.success('Specific Rating apply ho gaya.');
    } else {
      toast.success('Specific Rating band ho gaya.');
    }
  }

  function applyAddrating(enabled, result) {
    const next = enabled ? result ?? {} : null;
    try {
      if (enabled) window.localStorage.setItem('resident-addrating-applied', JSON.stringify(next));
      else window.localStorage.removeItem('resident-addrating-applied');
    } catch {}
    setAdvertisement(next);
  }

  function toggleRecommendation(enabled) {
    try {
      if (enabled) window.localStorage.setItem('resident-recommendation-applied', '1');
      else window.localStorage.removeItem('resident-recommendation-applied');
    } catch {}
    setRecommendationApplied(enabled);
    if (enabled) {
      toast.success('Neighbour Recommendation apply ho gaya.');
    } else {
      toast.success('Neighbour Recommendation band ho gaya.');
    }
  }


  function startRequest(serviceType) {
    setShowNotifications(false);
    setSelectedSubscriptionId(null);
    setRecommendedVisitor(null);
    if (serviceType) setSelectedServiceType(serviceType);
    setShowRequestFlow(true);
  }

  async function acceptRecommendation(details, notification) {
    setShowNotifications(false);
    setSelectedSubscriptionId(null);
    setSelectedServiceType(details.serviceName);
    setRecommendedVisitor({ ...details, notificationId: notification.notificationId });
    setShowRequestFlow(true);
    if (details.isReplacement) return;
    try {
      await community.dismiss(Number(notification.notificationId));
    } catch {
      // Booking can continue if deleting the already-opened notification fails.
    }
  }

  function openAdvertisedBooking(details, notification) {
    setShowNotifications(false);
    setSelectedSubscriptionId(null);
    setSelectedServiceType(details.serviceName);
    setRecommendedVisitor({ ...details, advertisementNotificationId: notification.notificationId });
    setShowRequestFlow(true);
  }

  const closeRequest = useCallback(() => {
    setShowRequestFlow(false);
    setSelectedServiceType(null);
    setRecommendedVisitor(null);
  }, []);

  function openAddAlternate() {
    setOpenProfileAlternates(true);
    setActiveTab('profile');
  }

  async function respondToAlternate(id, accepted) {
    try {
      await community.respondToAlternateInvitation(Number(id), accepted ? 'ACCEPTED' : 'REJECTED');
      toast.success(accepted ? 'Alternate invitation accepted' : 'Alternate invitation rejected');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : accepted ? 'Invitation accept nahi hui' : 'Invitation reject nahi hui');
    }
  }

  const homeProps = {
    sessionUser,
    profile,
    recommendationApplied,
    announcements: community.notifications,
    onSelectAdvertisedProvider: openAdvertisedBooking,
    onDismissAnnouncement: community.dismiss,
    onRequestService: startRequest,
    onViewSubscription: viewSubscription,
    outOfStation: residentOos,
    onOutOfStationChange: setResidentOos,
    onCancelOutOfStation: cancelResidentOos,
    onOpenOosCalendar: openOutOfStationCalendar,
    subscriptions: liveSubscriptions,
    neighbours: liveNeighbours,
    deliveries: community.deliveries,
    onSaveNote: community.saveNote,
    serviceDayChanges: community.serviceDayChanges,
    servicePauses: community.servicePauses,
    onDeliveryAction: community.updateDelivery,
    onOpenRating: openRating,
  };

  const narrow = (node) => <div className="resident-app-panel">{node}</div>;

  function renderScreen() {
    if (screen === 'notifications') {
      return (
        // Child props go to ResidentNotifications (src/app/resident/notification/ResidentNotifications.jsx).
        <ResidentNotifications
          totalNotifications={unreadCount}
          alternateRequests={alternateRequests}
          sentInvitations={community.pendingSentInvitations}
          coverageNotifications={community.coverageNotifications}
          onDismissCoverage={community.dismissCoverage}
          coverageUserId={Number(sessionUser?.userId)}
          onCoverageAction={community.respondToCoverage}
          onCancelInvitation={community.cancelInvitation}
          arrivals={liveArrivals}
          onSaveNote={community.saveNote}
          onConfirmDelivery={(id) => community.updateDelivery(id, 'APPROVED')}
          // Rating should be available after every confirmed delivery. The Tasks
          // switch only controls the optional task/ad flow, not delivery ratings.
          onRateDelivery={openRating}
          onAcceptAlternate={(id) => respondToAlternate(id, true)}
          onRejectAlternate={(id) => respondToAlternate(id, false)}
          databaseNotifications={community.notifications}
          splitServices={community.splitServices}
          onReplyToSplit={community.respondToSplit}
          onMarkDatabaseRead={(id) => void community.markRead(id)}
          onDismissDatabaseNotification={(id) => void community.dismiss(id)}
          residentUserId={Number(sessionUser?.userId)}
          onAcceptRecommendation={acceptRecommendation}
          onSelectAdvertisedProvider={openAdvertisedBooking}
          onBack={() => setShowNotifications(false)}
        />
      );
    }

    if (screen === 'detail') {
      return narrow(
        // Child props go to ServiceDetailScreen (src/app/resident/home/ResidentServiceDetail.jsx).
        <ServiceDetailScreen
          subscription={selectedSubscription}
          residentId={sessionUser?.userId}
          serviceDayChanges={community.serviceDayChanges}
          onBack={() => setSelectedSubscriptionId(null)}
          onPaymentUpdated={community.reload}
        />,
      );
    }

    if (screen === 'rating') {
      const ratingSubscription = community.subscriptions.find((item) => Number(item.subscriptionId) === Number(ratingDelivery?.subscriptionId));
      return <SpecificRating
        delivery={ratingDelivery}
        residentUserId={sessionUser?.userId}
        providerId={ratingSubscription?.providerId ?? ratingDelivery?.providerId}
        onClose={() => setRatingDelivery(null)}
        onSubmitted={() => { void community.reload(); setRatingDelivery(null); }}
      />;
    }

    if (screen === 'tasks') {
      return <ResidentTasks
        specificRatingApplied={specificRatingApplied}
        onApplySpecificRating={applySpecificRating}
        advertisement={advertisement}
        onApplyAddrating={applyAddrating}
        recommendationApplied={recommendationApplied}
        onToggleRecommendation={toggleRecommendation}
        residentId={sessionUser?.userId}
        neighbours={liveNeighbours}
        subscriptions={liveSubscriptions}
        onRefresh={community.reload}
        onBack={() => setActiveTab('home')}
      />;
    }

    if (screen === 'request') {
      return (
          // Child props go to RequestService (src/app/resident/request-service/RequestService.jsx).
        <RequestService
          initialService={selectedServiceType}
          recommendedVisitor={recommendedVisitor}
          onRequestSent={recommendedVisitor?.isReplacement || recommendedVisitor?.advertisementNotificationId
            ? () => community.dismiss(Number(recommendedVisitor.advertisementNotificationId ?? recommendedVisitor.notificationId))
            : undefined}
          sessionUser={sessionUser}
          onClose={closeRequest}
        />
      );
    }

    switch (screen) {
      case 'status':
        // Child props go to ResidentActivity (src/app/resident/activity/ResidentActivity.jsx).
        return <ResidentActivity deliveries={community.deliveries} />;
      case 'schedule':
        return (
          // Child props go to ResidentSchedule (src/app/resident/schedule/ResidentSchedule.jsx).
          <ResidentSchedule
            onViewSubscription={viewSubscription}
            outOfStation={residentOos}
            subscriptions={liveSubscriptions}
            deliveries={community.deliveries}
            serviceDayChanges={community.serviceDayChanges}
            extraServiceRequests={community.extraServiceRequests}
            servicePauses={community.servicePauses}
            splitServices={community.splitServices}
            providerReplacements={community.providerReplacements}
            assignments={community.assignedCoverage}
          />
        );
      case 'out-of-station':
        return (
          // Child props go to OutOfStationScreen (src/app/resident/schedule/out-of-station/OutOfStation.jsx).
          <OutOfStationScreen
            outOfStation={residentOos}
            onOutOfStationChange={setResidentOos}
            contacts={liveNeighbours}
            subscriptions={liveSubscriptions}
            onAddAlternate={openAddAlternate}
            onSaveOutOfStation={saveResidentOos}
            onClose={() => setActiveTab('home')}
          />
        );
      case 'profile':
        return narrow(
          // Child props go to ResidentProfile (src/app/resident/profile/ResidentProfile.jsx).
          <ResidentProfile
            accountProfile={profile}
            onProfileChange={onProfileChange}
            neighbours={liveNeighbours}
            servicesCount={liveSubscriptions.length}
            sessionUser={sessionUser}
            onUserChange={onUserChange}
            onLogout={onLogout}
            openAddAlternate={openProfileAlternates}
            onOpenAddAlternateDone={() => setOpenProfileAlternates(false)}
            onSaveAlternate={community.saveAlternate}
            onDeleteAlternate={community.deleteAlternate}
            onLoadNearbyResidents={community.loadNearby}
            onInviteAlternate={community.inviteAlternate}
            invitationStatuses={community.invitationStatuses}
          />,
        );
      case 'home':
      default:
        // Child props go to ResidentHome (src/app/resident/home/ResidentHome.jsx).
        return <ResidentHome {...homeProps} />;
    }
  }

  return (
    // Child props go to DashboardShell (src/global/components/DashboardShell/DashboardShell.jsx).
    <DashboardShell
      portalLabel="Resident"
      accent="blue"
      showingNotifications={showNotifications}
      pageKey={screen}
      items={NAV_ITEMS}
      activeId={screen === activeTab && activeTab !== 'out-of-station' ? activeTab : null}
      onSelect={selectTab}
      title={TITLES[screen]}
      onTitleClick={activeTab === 'home' && !showNotifications ? () => setActiveTab('tasks') : undefined}
      user={{ name: sessionUser?.name || 'Resident', subtitle: 'Resident' }}
      notifCount={unreadCount}
      onOpenNotifications={openNotifications}
      onLogout={onLogout}
      primaryAction={{ label: 'Request a service', shortLabel: 'Request', icon: PlusCircle, onClick: () => startRequest() }}
    >
      {renderScreen()}
    </DashboardShell>
  );
};
