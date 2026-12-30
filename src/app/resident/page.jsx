'use client';

import { projectNow } from '@/lib/projectClock';
import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Clock, Home, PlusCircle, UserCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { ResidentHome } from './home/ResidentHome';
import { ServiceDetailScreen } from './home/ResidentHomeDeliveries';
import { ResidentActivity } from './activity/ResidentActivity';
import { ResidentSchedule } from './schedule/ResidentSchedule';
import { ResidentProfile } from './profile/ResidentProfile';
import { ResidentNotifications } from './notification/ResidentNotifications';
import { RequestService } from './new-request/RequestService';
import { OutOfStationScreen, useResidentOutOfStation } from './out-of-station/OutOfStation';
import { deliveryPhase } from '@/lib/deliveryTime';
import { DashboardShell, DashboardPage } from '@/global/components';
import axios from '@/lib/axios';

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
};

export default function ResidentPage() {
  const { canAccess, sessionUser, onUserChange, onLogout } = usePortalAccess('resident');
  if (!canAccess) {
    return null;
  }

  return <DashboardPage Screen={ResidentApp} sessionUser={sessionUser} onUserChange={onUserChange} onLogout={onLogout} />;
}

const ResidentApp = ({ sessionUser, community, profile, onProfileChange, onUserChange, onLogout }) => {
  const [activeTab, setActiveTab] = useState('home');
  const [showRequestFlow, setShowRequestFlow] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [selectedServiceType, setSelectedServiceType] = useState(null);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState(null);
  const [openProfileAlternates, setOpenProfileAlternates] = useState(false);
  const [residentOos, setResidentOos] = useState({ active: false, selectedDates: [], serviceDecisions: [] });
  const [oneTimeOrders, setOneTimeOrders] = useState([]);
  const { saveResidentOos, cancelResidentOos } = useResidentOutOfStation(community, setResidentOos);

  useEffect(() => {
    if (!sessionUser?.userId) return undefined;
    let stopped = false;
    const load = async () => {
      try {
        const rows = await axios.get(`/servicerequest/resident/${sessionUser.userId}`);
        if (!stopped) setOneTimeOrders((Array.isArray(rows) ? rows : []).filter((row) => String(row.requestType ?? row.RequestType).toUpperCase() === 'ONE_TIME'));
      } catch (error) {
        console.error('Could not load daily service orders', error);
      }
    };
    load();
    const timer = window.setInterval(load, 5000);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [sessionUser?.userId]);

  async function markCashPaid(orderId) {
    await axios.post(`/servicerequest/${orderId}/pay`);
    toast.success('Cash payment recorded. Provider will confirm it in the app.');
    const rows = await axios.get(`/servicerequest/resident/${sessionUser.userId}`);
    setOneTimeOrders((Array.isArray(rows) ? rows : []).filter((row) => String(row.requestType ?? row.RequestType).toUpperCase() === 'ONE_TIME'));
  }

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
  else if (selectedSubscription) screen = 'detail';
  else if (showRequestFlow) screen = 'request';

  const liveNeighbours = community.alternates.map(alternateToResident);
  const unreadCount = community.unreadCount + alternateRequests.length + liveArrivals.length + community.pendingCoverageCount;

  function selectTab(tabId) {
    setShowNotifications(false);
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

  function startRequest(serviceType) {
    setShowNotifications(false);
    setSelectedSubscriptionId(null);
    if (serviceType) setSelectedServiceType(serviceType);
    setShowRequestFlow(true);
  }

  const closeRequest = useCallback(() => {
    setShowRequestFlow(false);
    setSelectedServiceType(null);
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
    onRequestService: startRequest,
    onViewSubscription: viewSubscription,
    outOfStation: residentOos,
    onOutOfStationChange: setResidentOos,
    onCancelOutOfStation: cancelResidentOos,
    onOpenOosCalendar: openOutOfStationCalendar,
    subscriptions: liveSubscriptions,
    deliveries: community.deliveries,
    onSaveNote: community.saveNote,
    serviceDayChanges: community.serviceDayChanges,
    onDeliveryAction: community.updateDelivery,
    oneTimeOrders,
    onMarkCashPaid: markCashPaid,
  };

  const narrow = (node) => <div className="resident-app-panel">{node}</div>;

  function renderScreen() {
    if (screen === 'notifications') {
      return (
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
          onAcceptAlternate={(id) => respondToAlternate(id, true)}
          onRejectAlternate={(id) => respondToAlternate(id, false)}
          databaseNotifications={community.notifications}
          onMarkDatabaseRead={(id) => void community.markRead(id)}
          onDismissDatabaseNotification={(id) => void community.dismiss(id)}
          onBack={() => setShowNotifications(false)}
        />
      );
    }

    if (screen === 'detail') {
      return narrow(
        <ServiceDetailScreen
          subscription={selectedSubscription}
          residentId={sessionUser?.userId}
          serviceDayChanges={community.serviceDayChanges}
          onSendDayChange={community.sendDayChange}
          onBack={() => setSelectedSubscriptionId(null)}
          onPaymentUpdated={community.reload}
        />,
      );
    }

    if (screen === 'request') {
      return (
        <RequestService
          initialService={selectedServiceType}
          sessionUser={sessionUser}
          onClose={closeRequest}
        />
      );
    }

    switch (screen) {
      case 'status':
        return <ResidentActivity deliveries={community.deliveries} />;
      case 'schedule':
        return (
          <ResidentSchedule
            onViewSubscription={viewSubscription}
            outOfStation={residentOos}
            subscriptions={liveSubscriptions}
            deliveries={community.deliveries}
            serviceDayChanges={community.serviceDayChanges}
            servicePauses={community.servicePauses}
            providerReplacements={community.providerReplacements}
            assignments={community.assignedCoverage}
          />
        );
      case 'out-of-station':
        return (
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
        return <ResidentHome {...homeProps} />;
    }
  }

  return (
    <DashboardShell
      portalLabel="Resident"
      accent="blue"
      showingNotifications={showNotifications}
      pageKey={screen}
      items={NAV_ITEMS}
      activeId={screen === activeTab && activeTab !== 'out-of-station' ? activeTab : null}
      onSelect={selectTab}
      title={TITLES[screen]}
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
