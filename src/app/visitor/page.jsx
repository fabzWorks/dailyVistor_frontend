'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  VisitorHome,
  VisitorSchedule,
  ResidentRecordDetail,
  VisitorMap,
  VisitorNotifications,
  VisitorProfile,
} from './components';
import { DashboardShell, DeliveryActivity, DashboardPage } from '@/global/components';

import { toast } from 'sonner';
import { readProviderId, pick, parseShiftDays } from '@/lib/apiHelpers';
import { projectTimeMs, parseProjectTimestamp, projectNow } from '@/lib/projectClock';

import { isDeliveryNavigationOpen, isLateTodayDelivery, isProviderOnDuty } from '@/lib/deliveryTime';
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

  return <DashboardPage Screen={VisitorApp} sessionUser={sessionUser} visitorShifts={visitorShifts} onUserChange={onUserChange} onLogout={onLogout} />;
}

function VisitorApp({ sessionUser, visitorShifts, community, profile, onProfileChange, onUserChange, onLogout }) {
  const [serviceRequests, setServiceRequests] = useState([]);
  const sendServiceRequest = useCallback((request) => {
    setServiceRequests((previous) => {
      const existing = previous.find((item) => item.id === request.id);
      if (!existing) return [request, ...previous];
      return previous.map((item) => item.id === request.id ? request : item);
    });
  }, []);
  const serviceName = profile?.provider?.serviceName;

  const position = useVisitorPosition();
  const { shifts: myShifts, shiftsUnavailable } = useVisitorShifts(sessionUser);
  const providerShifts = myShifts ?? visitorShifts;
  useVisitorRequests(sessionUser, sendServiceRequest, community.reload);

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
          latitude: invitation.requesterLatitude,
          longitude: invitation.requesterLongitude,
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
  const oneTimeOrders = serviceRequests.filter((r) => r.requestType === 'ONE_TIME' && ['delivered', 'completed'].includes(r.status));
  const updateOneTimeOrder = async (requestId, action) => {
    await axios.post(`/servicerequest/${requestId}/${action}`);
    toast.success(action === 'delivered' ? 'Order marked delivered' : 'Cash payment confirmed; receipt saved');
  };

  const handleNavigate = async (d) => {
    const done = ['COMPLETED', 'APPROVED', 'LATE', 'APPROVED_LATE'].includes(String(d.visitStatus ?? '').toUpperCase());
    if (done) throw new Error('This service is already completed.');
    const now = projectNow();
    const isLateToday = isLateTodayDelivery(d, now);
    const tripStarted = ['NAVIGATING', 'ON_THE_WAY'].includes(String(d.visitStatus ?? '').toUpperCase());
    if (!tripStarted && !d.isCoverageDelivery && !isProviderOnDuty(providerShifts, now)) throw new Error('Your duty hours have ended. Navigation cannot start now.');
    if (!tripStarted && !isDeliveryNavigationOpen(d, now) && !isLateToday) throw new Error("Navigate is available during today's delivery window.");
    let lateReason = null;
    if (isLateToday && !tripStarted) {
      lateReason = window.prompt(
        'You are late. Enter a short reason to send to the resident:',
        'My earlier delivery took longer than expected. I am on my way now.',
      )?.trim();
      if (!lateReason) throw new Error('Please enter a reason before starting late navigation.');
    }
    if (!tripStarted) await community.beginTrip(d.subscriptionId, lateReason);
    setNavSubId(d.subscriptionId);
    setShowNotifications(false);
    setActiveTab('map');
  };
  const handleArrivedDelivery = async (d) => {
    const now = projectNow();
    const hasStartedTrip = ['NAVIGATING', 'ON_THE_WAY'].includes(String(d.visitStatus ?? '').toUpperCase());
    const isLateToday = isLateTodayDelivery(d, now);
    if (!hasStartedTrip && !d.isCoverageDelivery && !isProviderOnDuty(providerShifts, now)) throw new Error('Your duty hours have ended.');
    if (!isDeliveryNavigationOpen(d, now) && !isLateToday && !hasStartedTrip) throw new Error('This delivery is outside its working window.');
    await community.updateDelivery(d.subscriptionId, 'ARRIVED');
  };
  const handleNear = (d, eta) => community.notifyNear(d.subscriptionId, eta);

  const allSubscriptions = community.subscriptions.map(subscriptionToUi);
  const scheduleClient = allSubscriptions.find((item) => item.id === scheduleClientId)
    ?? (() => {
      const delivery = community.deliveries.find((item) => String(item.subscriptionId) === String(scheduleClientId));
      return delivery ? {
        id: String(delivery.subscriptionId),
        residentId: String(delivery.residentId ?? ''),
        residentName: delivery.residentName || 'Resident',
        residentAddress: delivery.residentAddress || 'Address not added',
        serviceType: delivery.serviceName || 'Service',
        visitorName: sessionUser?.name || 'Service Provider',
        visitTime: delivery.visitTime,
        visitEndTime: delivery.visitEndTime,
        startDate: delivery.attendanceDate,
        schedule: 'One day',
        status: 'Active',
      } : null;
    })();
  const handleViewClient = (client) => {
    setScheduleClientId(String(client.id ?? client.subscriptionId));
    setOpenOosCalendar(false);
    setActiveTab('schedule');
  };
  const liveAlternates = community.alternates.map(alternateToProvider);
  const notifCount = community.unreadCount + pendingRequests.length + alternateRequests.length + community.pendingCoverageCount;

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

  const narrow = (node) => <div className="visitor-app-panel">{node}</div>;

  const screen = showNotifications ? 'notifications' : activeTab;

  function renderScreen() {
    if (screen === 'notifications') {
      return (
        <VisitorNotifications
          totalRequests={notifCount}
          onBack={() => setShowNotifications(false)}
          pendingRequests={pendingRequests}
          alternateRequests={alternateRequests}
          myLocation={profile?.address}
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
          serviceDayChanges={community.serviceDayChanges}
          onReplyToDayChange={community.respondToDayChange}
          onPaymentUpdated={community.reload}
          onMarkDatabaseRead={(id) => void community.markRead(id)}
          onDismissDatabaseNotification={(id) => void community.dismiss(id)}
        />
      );
    }

    switch (screen) {
      case 'schedule':
        if (scheduleClient) {
          return narrow(<ResidentRecordDetail subscription={scheduleClient} onBack={() => setScheduleClientId(null)} onPaymentUpdated={community.reload} />);
        }
        return (
          <>
            <VisitorSchedule
              openOosCalendar={openOosCalendar}
              onOosCalendarOpened={() => setOpenOosCalendar(false)}
              alternates={liveAlternates}
              outOfStation={outOfStation}
              onOosChange={setOutOfStation}
              subscriptions={allSubscriptions}
              deliveries={community.deliveries}
              shifts={providerShifts}
              providerLocation={profile?.address}
              serviceRadiusKm={profile?.provider?.serviceRadiusKm}
              onLoadNearbyProviders={community.loadNearby}
              onInviteProvider={community.inviteAlternate}
              invitationStatuses={community.invitationStatuses}
              onNavigate={handleNavigate}
              serviceDayChanges={community.serviceDayChanges}
              servicePauses={community.servicePauses}
              onViewClient={handleViewClient}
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
          <VisitorMap
            deliveries={community.deliveries}
            position={position}
            providerId={community.providerId}
            providerLocation={profile?.address}
            serviceRadiusKm={profile?.provider?.serviceRadiusKm}
            selectedId={navSubId}
            onSelect={setNavSubId}
            visitorName={sessionUser?.name || 'Service Provider'}
            shifts={providerShifts}
            onStartNavigation={handleNavigate}
            onNear={handleNear}
            onArrived={handleArrivedDelivery}
            oneTimeOrders={oneTimeOrders}
            onOneTimeDelivered={(id) => updateOneTimeOrder(id, 'delivered')}
            onConfirmOneTimePayment={(id) => updateOneTimeOrder(id, 'confirm-payment')}
            onViewClient={handleViewClient}
          />
        );
      case 'profile':
        return narrow(
          <VisitorProfile
            accountProfile={profile}
            shifts={providerShifts}
            shiftsUnavailable={shiftsUnavailable}
            onProfileChange={onProfileChange}
            alternates={liveAlternates}
            sessionUser={sessionUser}
            onUserChange={onUserChange}
            onLogout={onLogout}
            openAddAlternate={openProfileAlternates}
            onOpenAddAlternateDone={() => setOpenProfileAlternates(false)}
            onDeleteAlternate={community.deleteAlternate}
            onLoadNearbyProviders={community.loadNearby}
            onInviteProvider={community.inviteAlternate}
            invitationStatuses={community.invitationStatuses}
          />,
        );
      case 'activity':
        return <DeliveryActivity deliveries={community.deliveries} forVisitor onNavigate={handleNavigate} shifts={providerShifts} />;
      case 'home':
      default:
        return (
          <VisitorHome
            sessionUser={sessionUser}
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
            shifts={providerShifts}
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
    <DashboardShell
      portalLabel="Service Provider"
      accent="teal"
      showingNotifications={showNotifications}
      pageKey={screen}
      items={NAV_ITEMS}
      activeId={highlightedTab}
      onSelect={selectTab}
      title={TITLES[screen]}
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
  if (['accepted', 'rejected', 'delivered', 'completed'].includes(backendStatus)) {
    status = backendStatus;
  }

  return {
    id: 'db-' + requestId,
    residentName: String(requestRow.residentName ?? requestRow.ResidentName ?? 'Resident'),
    residentContact: String(requestRow.residentContact ?? requestRow.ResidentContact ?? ''),
    residentAddress: String(requestRow.residentAddress ?? requestRow.ResidentAddress ?? ''),
    serviceLabel: String(requestRow.serviceName ?? requestRow.ServiceName ?? 'Service'),
    providerName,
    startDate: String(requestRow.startDate ?? requestRow.StartDate ?? '').slice(0, 10),
    scheduleGroups: getRequestSchedule(requestRow),
    timestamp: new Date(parseProjectTimestamp(requestRow.createdAt) || projectTimeMs()),
    status: backendStatus,
    requestType: String(requestRow.requestType ?? requestRow.RequestType ?? 'SUBSCRIPTION').toUpperCase(),
    billingCycle: String(requestRow.billingCycle ?? requestRow.BillingCycle ?? 'MONTHLY').toUpperCase(),
    totalAmount: Number(requestRow.totalAmount ?? requestRow.TotalAmount ?? 0),
    paymentStatus: String(requestRow.paymentStatus ?? requestRow.PaymentStatus ?? 'NONE').toUpperCase(),
    paymentMethod: requestRow.paymentMethod ?? requestRow.PaymentMethod ?? null,
    paidAt: requestRow.paidAt ?? requestRow.PaidAt ?? null,
    notes: displayOrderItems(String(requestRow.notes ?? requestRow.Notes ?? '')),
    residentLatitude: Number(requestRow.residentLatitude ?? requestRow.ResidentLatitude),
    residentLongitude: Number(requestRow.residentLongitude ?? requestRow.ResidentLongitude),
    providerLatitude: Number(requestRow.providerLatitude ?? requestRow.ProviderLatitude),
    providerLongitude: Number(requestRow.providerLongitude ?? requestRow.ProviderLongitude),
  };
}

function displayOrderItems(notes) {
  const itemJson = notes.split(' • Note: ')[0];
  try {
    const items = JSON.parse(itemJson);
    if (Array.isArray(items)) return items.map((item) => `${item.productName} (${item.quantity} ${item.unit})`).join(', ');
  } catch {}
  return notes;
}

function useVisitorRequests(sessionUser, saveServiceRequest, refreshDeliveries) {
  useEffect(function watchVisitorRequests() {
    if (!sessionUser || !sessionUser.userId || sessionUser.role !== 'PROVIDER') {
      return;
    }

    let stopped = false;
    let providerId = 0;
    const repairedOrders = new Set();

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

        let deliveryListChanged = false;
        for (const requestRow of requestRows) {
          const request = requestForScreen(requestRow, sessionUser.name);
          if (request) {
            saveServiceRequest(request);

            const requestId = Number(requestRow.requestId ?? requestRow.RequestId ?? requestRow.request_id);
            const status = String(requestRow.status ?? requestRow.Status ?? '').toUpperCase();
            const type = String(requestRow.requestType ?? requestRow.RequestType ?? '').toUpperCase();
            if (type === 'ONE_TIME' && ['ACCEPTED', 'DELIVERED', 'COMPLETED'].includes(status) && !repairedOrders.has(requestId)) {
              repairedOrders.add(requestId);
              try {
                await axios.post(`/servicerequest/${requestId}/ensure-delivery`);
                deliveryListChanged = true;
              } catch (error) {
                repairedOrders.delete(requestId);
                // Next poll can retry if the API/server is temporarily unavailable.
                console.error(`Unable to add accepted daily order ${requestId} to today's route`, error);
              }
            }
          }
        }
        if (deliveryListChanged && !stopped) {
          await refreshDeliveries();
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
  }, [sessionUser, saveServiceRequest, refreshDeliveries]);
}
