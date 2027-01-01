'use client';

import { useCallback, useEffect, useState } from 'react';
import { VisitorHome } from './home/VisitorHome';
import { VisitorSchedule } from './schedule/VisitorSchedule';
import { ResidentRecordDetail } from './schedule/ResidentRecordDetail';
import { VisitorMap } from './map/VisitorMap';
import { VisitorNotifications } from './notification/VisitorNotifications';
import { VisitorProfile } from './profile/VisitorProfile';
import { useVisitorDeparture } from './profile/permannetcvisitor removed';
import { VisitorActivity } from './activity/VisitorActivity';
import { VisitorTasks } from './tasks/VisitorTasks';
import { useSimpleAd } from './tasks/simple add';
import { DashboardShell, DashboardPage } from '@/global/components';

import { toast } from 'sonner';
import { readProviderId, pick, parseShiftDays } from '@/lib/apiHelpers';
import { projectTimeMs, parseProjectTimestamp } from '@/lib/projectClock';

import { isDeliveryNavigationOpen } from '@/lib/deliveryTime';
import { subscriptionToUi, alternateToProvider, expandDays, parseGroups } from '@/lib/communityMappers';
import axios from '@/lib/axios';
import { usePortalAccess } from '@/lib/usePortalAccess';
import { NAV_ITEMS, TITLES } from './navigation';
import './page.css';

export default function VisitorPage() {
  const { canAccess, sessionUser, visitorShifts, onUserChange, onLogout } = usePortalAccess('visitor');
  if (!canAccess) {
    return null;
  }

  // Child props go to DashboardPage (src/global/components/DashboardPage/DashboardPage.jsx).
  return <DashboardPage Screen={VisitorApp} sessionUser={sessionUser} visitorShifts={visitorShifts} onUserChange={onUserChange} onLogout={onLogout} />;
}

// Parent props come from DashboardPage (src/global/components/DashboardPage/DashboardPage.jsx).
function VisitorApp({ sessionUser, visitorShifts, community, profile, onProfileChange, onUserChange, onLogout }) {
  const accountRemoval = useVisitorDeparture(sessionUser?.userId, onLogout);
  const simpleAd = useSimpleAd(sessionUser?.userId, Boolean(accountRemoval.departure?.noticeEndsAt));
  const [serviceRequests, setServiceRequests] = useState([]);
  const sendServiceRequest = useCallback((request) => {
    setServiceRequests((previous) => {
      const existing = previous.find((item) => item.id === request.id);
      if (!existing) return [request, ...previous];
      if (existing.status !== 'pending') return previous;
      return previous.map((item) => item.id === request.id ? request : item);
    });
  }, []);
  const serviceName = profile?.provider?.serviceName;

  const position = useVisitorPosition();
  const { shifts: myShifts, shiftsUnavailable } = useVisitorShifts(sessionUser);
  useVisitorRequests(sessionUser, sendServiceRequest);

  const [activeTab, setActiveTab] = useState('home');
  const [openOosCalendar, setOpenOosCalendar] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [outOfStation, setOutOfStation] = useState({ active: false, decisions: [] });
  const [openProfileAlternates, setOpenProfileAlternates] = useState(false);
  const [alternateRequests, setAlternateRequests] = useState([]);
  const [navSubId, setNavSubId] = useState(null);
  const [scheduleClientId, setScheduleClientId] = useState(null);

  useEffect(function updateAlternateRequests() {
    const incomingRequests = [];
    for (const invitation of community.alternateInvitations) {
      if (invitation.inviteeId === sessionUser?.userId && invitation.status === 'PENDING') {
        incomingRequests.push({
          id: String(invitation.invitationId),
          name: invitation.requesterName,
          address: invitation.requesterLocation,
          createdAt: invitation.createdAt,
        });
      }
    }
    setAlternateRequests(incomingRequests);
  }, [community.alternateInvitations, sessionUser?.userId]);
  useEffect(() => {
    const decisions = community.outOfStationDecisions.flatMap((row) => {
      const sub = community.subscriptions.find((item) => item.subscriptionId === row.subscriptionId);
      if (!sub) return [];
      const service = subscriptionToUi(sub);
      return [{
        decisionId: row.decisionId,
        subscriptionId: service.id,
        serviceType: service.serviceType,
        residentId: service.residentId,
        residentName: service.residentName,
        date: String(row.serviceDate).slice(0, 10),
        action: row.action === 'SKIP' ? 'skip' : 'alternate',
        alternateId: row.alternateId,
        alternateName: row.alternateName,
        coverageStatus: row.coverageStatus,
      }];
    });
    setOutOfStation({ active: decisions.length > 0, decisions });
  }, [community.outOfStationDecisions, community.subscriptions]);
  const saveProviderOos = async (date, decisions) => {
    await community.saveOutOfStation({
      startDate: date,
      endDate: date,
      action: 'PAUSE',
      decisions: decisions.map((decision) => ({
        subscriptionId: Number(decision.subscriptionId),
        serviceDate: decision.date,
        action: decision.action === 'skip' ? 'SKIP' : 'ALTERNATE',
        alternateId: decision.alternateId ? Number(decision.alternateId) : null,
      })),
    });
  };
  const cancelProviderOos = async () => {
    const active = community.outOfStation.filter((x) => ['ACTIVE', 'PENDING'].includes(String(x.status).toUpperCase()));
    if (active.length) await Promise.all(active.map((x) => community.cancelOut(x.oosId)));
    else throw new Error('Koi active Out of Station record nahi mila.');
  };
  const pendingRequests = serviceRequests.filter((r) => r.status === 'pending');
  const pendingExtraServiceRequests = community.extraServiceRequests.filter((request) => request.status === 'PENDING');
  const notifCount = community.unreadCount + pendingRequests.length + alternateRequests.length + community.pendingCoverageCount + pendingExtraServiceRequests.length;

  const handleNavigate = async (d) => {
    if (!isDeliveryNavigationOpen(d)) throw new Error("Navigate is available only during the delivery window and your working hours.");
    await community.beginTrip(d.subscriptionId);
    setNavSubId(d.subscriptionId);
    setShowNotifications(false);
    setActiveTab('map');
  };
  const handleArrivedDelivery = async (d) => {
    if (!isDeliveryNavigationOpen(d)) throw new Error('This delivery is outside its working window.');
    await community.updateDelivery(d.subscriptionId, 'ARRIVED');
  };
  const handleNear = (d, eta) => community.notifyNear(d.subscriptionId, eta);

  const allSubscriptions = community.subscriptions.map(subscriptionToUi);
  const scheduleClient = allSubscriptions.find((item) => item.id === scheduleClientId);
  const liveAlternates = community.alternates.map(alternateToProvider);

  const handleCancelOos = async () => {
    try {
      await cancelProviderOos();
      setOutOfStation({ active: false, decisions: [] });
      toast.success('Out of Station cancel ho gaya');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Cancel nahi ho saka');
    }
  };

  async function respondToRequest(id, accepted) {
    const request = pendingRequests.find((item) => item.id === id);
    const action = accepted ? 'accept' : 'reject';
    try {
      await axios.post(`/servicerequest/${Number(id.slice(3))}/${action}`);
      const status = accepted ? 'accepted' : 'rejected';
      setServiceRequests((previous) => previous.map((item) => item.id === id ? { ...item, status } : item));
      void community.reload();
      if (request && accepted) toast.success(`Accepted: ${request.serviceLabel} for ${request.residentName}`);
      if (request && !accepted) toast.error(`Declined: ${request.serviceLabel} request`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Could not ${action} request`);
    }
  }

  const handleAddAlternate = () => {
    setOpenProfileAlternates(true);
    setActiveTab('profile');
  };

  async function respondToAlternate(id, accepted) {
    try {
      await community.respondToAlternateInvitation(Number(id), accepted ? 'ACCEPTED' : 'REJECTED');
      setAlternateRequests((previous) => previous.filter((item) => item.id !== id));
      toast.success(accepted ? 'Coworker invitation accepted' : 'Coworker invitation declined');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : accepted ? 'Invitation accept nahi hui' : 'Invitation reject nahi hui');
    }
  }

  async function respondToExtraServiceRequest(id, accepted) {
    try {
      await community.respondToExtraServiceRequest(id, accepted);
      toast.success(accepted ? 'Extra service accept kar di.' : 'Extra service decline kar di.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Extra service request ka jawab save nahi hua.');
    }
  }

  const narrow = (node) => <div className="visitor-app-panel">{node}</div>;

  const screen = showNotifications ? 'notifications' : activeTab;

  function renderScreen() {
    if (screen === 'tasks') {
      return <VisitorTasks ad={simpleAd} userId={sessionUser?.userId} subscriptions={allSubscriptions}
        onRefresh={community.reload} onBack={() => setActiveTab('home')} />;
    }

    if (screen === 'notifications') {
      return (
        // Child props go to VisitorNotifications (src/app/visitor/notification/VisitorNotifications.jsx).
        <VisitorNotifications
          totalRequests={notifCount}
          onBack={() => setShowNotifications(false)}
          pendingRequests={pendingRequests}
          alternateRequests={alternateRequests}
          sentInvitations={community.pendingSentInvitations}
          coverageNotifications={community.coverageNotifications}
          onDismissCoverage={community.dismissCoverage}
          coverageUserId={Number(sessionUser?.userId)}
          onCoverageAction={community.respondToCoverage}
          onCancelInvitation={community.cancelInvitation}
          onAcceptAlternate={(id) => respondToAlternate(id, true)}
          onRejectAlternate={(id) => respondToAlternate(id, false)}
          onAccept={(id) => respondToRequest(id, true)}
          onReject={(id) => respondToRequest(id, false)}
          databaseNotifications={community.notifications}
          splitServices={community.splitServices}
          onReplyToSplit={community.respondToSplit}
          serviceDayChanges={community.serviceDayChanges}
          onReplyToDayChange={community.respondToDayChange}
          lateVisitRequests={community.lateVisitRequests}
          onReplyToLateVisit={community.respondToLateVisit}
          extraServiceRequests={community.extraServiceRequests}
          onRespondExtraServiceRequest={respondToExtraServiceRequest}
          onPaymentUpdated={community.reload}
          onMarkDatabaseRead={(id) => void community.markRead(id)}
          onDismissDatabaseNotification={(id) => void community.dismiss(id)}
        />
      );
    }

    switch (screen) {
      case 'schedule':
        if (scheduleClient) {
          return narrow(/* Child props go to ResidentRecordDetail (src/app/visitor/schedule/ResidentRecordDetail.jsx). */ <ResidentRecordDetail subscription={scheduleClient} providerUserId={sessionUser?.userId} visitorName={sessionUser?.name} averageRating={profile?.provider?.rating} ratingCount={profile?.provider?.ratingCount} onBack={() => setScheduleClientId(null)} onPaymentUpdated={community.reload} />);
        }
        return (
          <>
            {/* Child props go to VisitorSchedule (src/app/visitor/schedule/VisitorSchedule.jsx). */}
            <VisitorSchedule
              openOosCalendar={openOosCalendar}
              onOosCalendarOpened={() => setOpenOosCalendar(false)}
              alternates={liveAlternates}
              outOfStation={outOfStation}
              averageRating={profile?.provider?.rating ?? 0}
              ratingCount={profile?.provider?.ratingCount ?? 0}
              onOosChange={setOutOfStation}
              subscriptions={allSubscriptions}
              serviceDayChanges={community.serviceDayChanges}
              extraServiceRequests={community.extraServiceRequests}
              servicePauses={community.servicePauses}
              splitServices={community.splitServices}
              onViewClient={(subscription) => setScheduleClientId(subscription.id)}
              shifts={myShifts ?? visitorShifts}
              onAddAlternate={handleAddAlternate}
              onSaveOutOfStation={saveProviderOos}
              assignments={community.assignedCoverage}
              deliveryRedirects={community.deliveryRedirects}
              onCancelOutOfStation={cancelProviderOos}
            />
          </>
        );
      case 'map':
        return (
          // Child props go to VisitorMap (src/app/visitor/map/VisitorMap.jsx).
          <VisitorMap
            deliveries={community.deliveries}
            position={position}
            selectedId={navSubId}
            onSelect={setNavSubId}
            visitorName={sessionUser?.name || 'Service Provider'}
            onNavigate={handleNavigate}
            onNear={handleNear}
            onArrived={handleArrivedDelivery}
          />
        );
      case 'profile':
        return narrow(
          // Child props go to VisitorProfile (src/app/visitor/profile/VisitorProfile.jsx).
          <VisitorProfile
            accountProfile={profile}
            shifts={myShifts}
            shiftsUnavailable={shiftsUnavailable}
            onProfileChange={onProfileChange}
            alternates={liveAlternates}
            sessionUser={sessionUser}
            onUserChange={onUserChange}
            onLogout={onLogout}
            accountRemoval={accountRemoval}
            openAddAlternate={openProfileAlternates}
            onOpenAddAlternateDone={() => setOpenProfileAlternates(false)}
            onDeleteAlternate={community.deleteAlternate}
            onLoadNearbyProviders={community.loadNearby}
            onInviteProvider={community.inviteAlternate}
            invitationStatuses={community.invitationStatuses}
          />,
        );
      case 'activity':
        return <VisitorActivity deliveries={community.deliveries} />;
      case 'home':
      default:
        return (
          // Child props go to VisitorHome (src/app/visitor/home/VisitorHome.jsx).
          <VisitorHome
            sessionUser={sessionUser}
            ad={simpleAd}
            serviceName={serviceName}
            onOpenNotifications={() => setShowNotifications(true)}
            onLogout={onLogout}
            outOfStation={outOfStation}
            onCancelOos={handleCancelOos}
            notifCount={notifCount}
            onOpenOosCalendar={() => {
              setScheduleClientId(null);
              setOpenOosCalendar(true);
              setActiveTab('schedule');
            }}
            providerId={community.providerId}
            deliveries={community.deliveries}
            position={position}
            onNavigate={handleNavigate}
            onArrived={handleArrivedDelivery}
          />
        );
    }
  }

  function selectTab(tabId) {
    setShowNotifications(false);
    setScheduleClientId(null);
    setOpenOosCalendar(false);
    setActiveTab(tabId);
  }

  const highlightedTab = showNotifications ? null : activeTab;

  return (
    // Child props go to DashboardShell (src/global/components/DashboardShell/DashboardShell.jsx).
    <DashboardShell
      portalLabel="Service Provider"
      accent="teal"
      showingNotifications={showNotifications}
      pageKey={screen}
      items={NAV_ITEMS}
      activeId={highlightedTab}
      onSelect={selectTab}
      title={TITLES[screen]}
      onTitleClick={activeTab === 'home' && !showNotifications ? () => setActiveTab('tasks') : undefined}
      user={{ name: sessionUser?.name || 'Service Provider', subtitle: serviceName || 'Service Provider' }}
      notifCount={notifCount}
      onOpenNotifications={() => setShowNotifications(true)}
      onLogout={onLogout}
    >
      {renderScreen()}
    </DashboardShell>
  );
}

function useVisitorPosition() {
  const [position, setPosition] = useState(undefined);

  useEffect(function watchVisitorPosition() {
    const geolocation = navigator.geolocation;
    if (!geolocation) {
      setPosition(null);
      return;
    }

    function savePosition(result) {
      setPosition({ lat: result.coords.latitude, lng: result.coords.longitude });
    }

    function handlePositionError() {
      setPosition(function keepLastPosition(lastPosition) {
        if (lastPosition === undefined) {
          return null;
        }
        return lastPosition;
      });
    }

    const watchId = geolocation.watchPosition(savePosition, handlePositionError, {
      maximumAge: 60000,
      timeout: 8000,
    });

    return function stopWatchingPosition() {
      geolocation.clearWatch(watchId);
    };
  }, []);

  return position;
}

function useVisitorShifts(sessionUser) {
  const [myShifts, setMyShifts] = useState(null);
  const [shiftsUnavailable, setShiftsUnavailable] = useState(false);

  useEffect(function watchVisitorShifts() {
    if (!sessionUser || !sessionUser.userId || sessionUser.role !== 'PROVIDER') {
      return;
    }

    let stopped = false;

    async function loadShifts() {
      try {
        const provider = await axios.get(`/serviceprovider/user/${sessionUser.userId}`);
        const providerId = readProviderId(provider);
        if (!providerId) throw new Error('Provider profile is unavailable.');
        const rows = await axios.get(`/shift/provider/${providerId}`);
        if (!Array.isArray(rows) || rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row))) {
          throw new Error('Shift data is unavailable.');
        }
        const shifts = rows.map((row, index) => ({
          id: String(pick(row, 'shiftId', 'ShiftId', 'shift_id') ?? index),
          label: String(pick(row, 'label', 'Label', 'shiftLabel') ?? `Shift ${index + 1}`),
          from: String(pick(row, 'startTime', 'StartTime', 'start_time') ?? '06:00').slice(0, 5),
          to: String(pick(row, 'endTime', 'EndTime', 'end_time') ?? '07:00').slice(0, 5),
          days: parseShiftDays(pick(row, 'days', 'Days', 'day'))
        }));
        if (!stopped) {
          setMyShifts(shifts);
          setShiftsUnavailable(false);
        }
      } catch {
        if (!stopped) setShiftsUnavailable(true);
      }
    }

    loadShifts();
    const refreshTimer = window.setInterval(loadShifts, 30000);

    return function stopLoadingShifts() {
      stopped = true;
      window.clearInterval(refreshTimer);
    };
  }, [sessionUser]);

  return { shifts: myShifts, shiftsUnavailable };
}

function getRequestSchedule(requestRow) {
  const savedGroups = parseGroups(requestRow.groupsJson);

  if (!savedGroups || savedGroups.length === 0) {
    return [{
      days: expandDays(requestRow.selectedDays),
      from: requestRow.fromTime ?? '06:00',
      to: requestRow.toTime ?? '07:00',
    }];
  }

  const schedule = [];
  for (const group of savedGroups) {
    const productDetails = [];
    for (const product of group.items) {
      productDetails.push(product.productName + ': ' + product.quantity);
    }

    schedule.push({
      days: group.days,
      from: group.from,
      to: group.to,
      details: productDetails.join(', '),
    });
  }

  return schedule;
}

function requestForScreen(requestRow, providerName) {
  const requestId = Number(requestRow.requestId ?? requestRow.RequestId ?? requestRow.request_id);
  if (!requestId) {
    return null;
  }

  const backendStatus = String(requestRow.status ?? requestRow.Status ?? 'PENDING').toLowerCase();
  let status = 'pending';
  if (backendStatus === 'accepted' || backendStatus === 'rejected') {
    status = backendStatus;
  }

  return {
    id: 'db-' + requestId,
    residentName: String(requestRow.residentName ?? 'Resident'),
    residentAddress: String(requestRow.residentAddress ?? ''),
    serviceLabel: String(requestRow.serviceName ?? 'Service'),
    providerName,
    startDate: String(requestRow.startDate ?? '').slice(0, 10),
    scheduleGroups: getRequestSchedule(requestRow),
    timestamp: new Date(parseProjectTimestamp(requestRow.createdAt) || projectTimeMs()),
    status,
  };
}

function useVisitorRequests(sessionUser, saveServiceRequest) {
  useEffect(function watchVisitorRequests() {
    if (!sessionUser || !sessionUser.userId || sessionUser.role !== 'PROVIDER') {
      return;
    }

    let stopped = false;
    let providerId = 0;

    async function loadRequests() {
      if (document.visibilityState === 'hidden') {
        return;
      }

      try {
        if (!providerId) {
          const provider = await axios.get(`/serviceprovider/user/${sessionUser.userId}`);
          providerId = readProviderId(provider);
        }
        if (!providerId) {
          return;
        }

        const requestRows = await axios.get(`/servicerequest/provider/${providerId}`);
        if (stopped) {
          return;
        }

        for (const requestRow of requestRows) {
          const request = requestForScreen(requestRow, sessionUser.name);
          if (request) {
            saveServiceRequest(request);
          }
        }
      } catch (error) {
        console.error('Unable to load provider service requests', error);
      }
    }

    loadRequests();
    const refreshTimer = window.setInterval(loadRequests, 4000);
    document.addEventListener('visibilitychange', loadRequests);
    window.addEventListener('focus', loadRequests);

    return function stopLoadingRequests() {
      stopped = true;
      window.clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', loadRequests);
      window.removeEventListener('focus', loadRequests);
    };
  }, [sessionUser, saveServiceRequest]);
}
