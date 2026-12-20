'use client';

import { projectNow } from '@/lib/projectClock';
import { useState } from 'react';
import { PlusCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  ResidentHome,useResidentHomeNavigation, ResidentActivity,ResidentSchedule,
  ResidentProfile,
  ResidentNotifications,
  RequestService,
  ServiceDetailScreen,
  useResidentOutOfStation,
} from './components';
import { deliveryPhase } from '@/lib/deliveryTime';
import { DashboardShell, DashboardPage } from '@/global/components';

import { subscriptionToUi, alternateToResident } from '@/lib/communityMappers';
import { usePortalAccess } from '@/lib/usePortalAccess';
import './page.css';

export default function ResidentPage() {
  const { canAccess, sessionUser, onUserChange, onLogout } = usePortalAccess('resident');
  if (!canAccess) {
    return null;
  }

  return <DashboardPage Screen={ResidentApp} sessionUser={sessionUser} onUserChange={onUserChange} onLogout={onLogout} />;
}

const ResidentApp = ({ sessionUser, community, profile, onProfileChange, onUserChange, onLogout }) => {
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
  const navigation = useResidentHomeNavigation(liveSubscriptions);
  const { screen, selectedSubscription } = navigation;
  const liveNeighbours = community.alternates.map(alternateToResident);
  const unreadCount = community.unreadCount + alternateRequests.length + liveArrivals.length + community.pendingCoverageCount;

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
    onRequestService: navigation.onStartRequest,
    onViewSubscription: navigation.onViewSubscription,
    outOfStation: residentOos,
    onOutOfStationChange: setResidentOos,
    onCancelOutOfStation: cancelResidentOos,
    onOpenOosCalendar: navigation.onOpenOosCalendar,
    subscriptions: liveSubscriptions,
    deliveries: community.deliveries,
    onSaveNote: community.saveNote,
    serviceDayChanges: community.serviceDayChanges,
    onDeliveryAction: community.updateDelivery,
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
          onBack={navigation.closeNotifications}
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
          onBack={navigation.closeSubscription}
          onPaymentUpdated={community.reload}
        />,
      );
    }

    if (screen === 'request') {
      return (
        <RequestService
          initialService={navigation.selectedServiceType}
          sessionUser={sessionUser}
          onClose={navigation.closeRequest}
        />
      );
    }

    switch (screen) {
      case 'status':
        return <ResidentActivity deliveries={community.deliveries} />;
      case 'schedule':
        return (
          <>
            <ResidentSchedule
              openOosCalendar={navigation.openOosCalendar}
              onOosCalendarOpened={navigation.onOosCalendarOpened}
              onViewSubscription={navigation.onViewSubscription}
              outOfStation={residentOos}
              onOutOfStationChange={setResidentOos}
              neighbours={liveNeighbours}
              subscriptions={liveSubscriptions}
              deliveries={community.deliveries}
              serviceDayChanges={community.serviceDayChanges}
              servicePauses={community.servicePauses}
              providerReplacements={community.providerReplacements}
              onAddAlternate={navigation.onAddAlternate}
              onSaveOutOfStation={saveResidentOos}
              assignments={community.assignedCoverage}
              onCancelOutOfStation={cancelResidentOos}
            />
          </>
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
            openAddAlternate={navigation.openProfileAlternates}
            onOpenAddAlternateDone={navigation.onOpenAddAlternateDone}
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
      showingNotifications={navigation.showNotifications}
      pageKey={screen}
      items={navigation.items}
      activeId={navigation.highlightedTab}
      onSelect={navigation.onSelectTab}
      title={navigation.title}
      user={{ name: sessionUser?.name || 'Resident', subtitle: 'Resident' }}
      notifCount={unreadCount}
      onOpenNotifications={navigation.onOpenNotifications}
      onLogout={onLogout}
      primaryAction={{ label: 'Request a service', icon: PlusCircle, onClick: () => navigation.onStartRequest() }}
    >
      {renderScreen()}
    </DashboardShell>
  );
};
