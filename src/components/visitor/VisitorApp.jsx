'use client';

import React, { useEffect, useState } from 'react';
import { Home, CalendarDays, Clock, MapPin, UserCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { VisitorHome } from '@/components/visitor/HomeTab';
import { VisitorSchedule } from '@/components/visitor/ScheduleTab';
import { ResidentRecordDetail } from '@/components/visitor/ResidentRecordDetail';
import { VisitorMap } from '@/components/visitor/MapTab';
import { VisitorNotifications } from '@/components/visitor/NotificationsTab';
import { VisitorProfile } from '@/components/visitor/VisitorProfile';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { DeliveryActivity } from '@/components/shared/DeliveryActivity';

import { useAppState } from '@/context/AppState';

import { toast } from 'sonner';
import { getProviderByUserId, getProviderShifts } from '@/services/shiftService';
import { getProviderRequests } from '@/services/communityService';
import { readProviderId } from '@/utils/apiHelpers';
import { useFullProfile } from '@/hooks/useFullProfile';

import { useCommunityData } from '@/hooks/useCommunityData';
import { isDeliveryNavigationOpen } from '@/utils/deliveryTime';
import { subscriptionToUi, alternateToProvider, parseGroups, expandDays } from '@/utils/communityMappers';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'activity', label: 'Activity', icon: Clock },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'map', label: 'Map', icon: MapPin },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
];

const TITLES = {
  home: 'Home',
  activity: 'Activity',
  schedule: 'Service Management',
  map: 'Route map',
  profile: 'Profile',
};

function makeSubscriptionFromRequest(req) {
  const firstGroup = req.scheduleGroups[0];
  const scheduleStr = req.scheduleGroups.flatMap((g) => g.days).join(', ');
  return {
    id: `dyn-${req.id}`,
    residentId: `res-${req.id}`,
    residentName: req.residentName,
    residentAddress: req.residentAddress,
    serviceType: req.serviceLabel,
    startDate: req.startDate,
    schedule: scheduleStr,
    status: 'Active',
    monthlyRate: 0,
    visitorId: 'v1',
    visitorName: req.providerName,
    visitTime: firstGroup ? `${firstGroup.from}` : '07:00 AM',
    visitEndTime: firstGroup ? `${firstGroup.to}` : '08:00 AM',
  };
}

export const VisitorApp = ({ onLogout }) => {
  const { serviceRequests, sendServiceRequest, acceptServiceRequest, rejectServiceRequest, visitorShifts, sessionUser } = useAppState();
  const community = useCommunityData(sessionUser);
  const { profile: myProfile } = useFullProfile(sessionUser?.userId);
  const serviceName = myProfile?.provider?.serviceName;
  const [position, setPosition] = useState(undefined);

  useEffect(() => {
    const gps = navigator.geolocation;
    if (!gps) {
      setPosition(null);
      return;
    }
    const watchId = gps.watchPosition(
      ({ coords }) => setPosition({ lat: coords.latitude, lng: coords.longitude }),
      () => setPosition((lastPosition) => lastPosition ?? null),
      { maximumAge: 60000, timeout: 8000 },
    );
    return () => gps.clearWatch(watchId);
  }, []);

  // His real shifts (name, time, days) from the database - shown in Schedule > My Week
  const [myShifts, setMyShifts] = useState([]);
  useEffect(() => {
    if (!sessionUser?.userId || sessionUser.role !== 'PROVIDER') return;
    let cancelled = false;
    const load = () =>
      getProviderShifts(sessionUser.userId)
        .then((rows) => {
          if (!cancelled) setMyShifts(rows);
        })
        .catch(() => undefined);
    void load();
    const timer = window.setInterval(load, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sessionUser]);

  useEffect(() => {
    const incoming = community.alternateInvitations
      .filter((item) => item.inviteeId === sessionUser?.userId && item.status === 'PENDING')
      .map((item) => ({
        id: String(item.invitationId),
        name: item.requesterName,
        address: item.requesterLocation,
        createdAt: item.createdAt,
      }));
    setAlternateRequests(incoming);
  }, [community.alternateInvitations, sessionUser?.userId]);
  useEffect(() => {
    const active = community.outOfStation.some((period) => period.status === 'ACTIVE');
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
    setOutOfStation({ active, decisions: active ? decisions : [] });
  }, [community.outOfStation, community.outOfStationDecisions, community.subscriptions]);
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
    const active = community.outOfStation.filter((x) => String(x.status).toUpperCase() === 'ACTIVE');
    if (active.length) await Promise.all(active.map((x) => community.cancelOut(x.oosId)));
    else throw new Error('Koi active Out of Station record nahi mila.');
  };
  const pendingRequests = serviceRequests.filter((r) => r.status === 'pending');

  const [activeTab, setActiveTab] = useState('home');
  const [showNotifications, setShowNotifications] = useState(false);
  const [outOfStation, setOutOfStation] = useState({ active: false, decisions: [] });
  const [alternates, setAlternates] = useState([]);
  const [dynamicSubs, setDynamicSubs] = useState([]);
  const [openProfileAlternates, setOpenProfileAlternates] = useState(false);
  const [alternateRequests, setAlternateRequests] = useState([]);
  const [navSubId, setNavSubId] = useState(null);
  const [scheduleClientId, setScheduleClientId] = useState(null);

  // Navigate: the trip is saved in the backend, then the Map tab opens and GPS tracking starts by itself.
  const handleNavigate = async (d) => {
    if (!isDeliveryNavigationOpen(d)) throw new Error("Navigate is available only during the delivery window and your working hours.");
    await community.beginTrip(d.subscriptionId);
    setNavSubId(d.subscriptionId);
    setShowNotifications(false);
    setActiveTab('map');
  };
  // "I am Arrived": backend sets ARRIVED and notifies the resident, who confirms with OK.
  const handleArrivedDelivery = async (d) => {
    if (!isDeliveryNavigationOpen(d)) throw new Error('This delivery is outside its working window.');
    await community.updateDelivery(d.subscriptionId, 'ARRIVED');
  };
  // 10 minutes away: backend notifies the resident (only once per delivery per day).
  const handleNear = (d, eta) => community.notifyNear(d.subscriptionId, eta);

  // Real requests for the signed-in provider (ASP.NET/MySQL). Checked every 4 seconds, so a new request shows up at once.
  useEffect(() => {
    if (!sessionUser?.userId || sessionUser.role !== 'PROVIDER') return;
    let cancelled = false;
    let providerId = 0;
    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        if (!providerId) providerId = readProviderId(await getProviderByUserId(sessionUser.userId));
        if (!providerId) return;
        const rows = await getProviderRequests(providerId);
        if (cancelled) return;
        rows.forEach((row) => {
          const requestId = Number(row.requestId ?? row.RequestId ?? row.request_id);
          if (!requestId) return;
          const statusRaw = String(row.status ?? row.Status ?? 'PENDING').toLowerCase();
          const groups = parseGroups(row.groupsJson);
          const fallbackFrom = String(row.fromTime ?? '06:00').slice(0, 5);
          const fallbackTo = String(row.toTime ?? '07:00').slice(0, 5);
          sendServiceRequest({
            id: `db-${requestId}`,
            residentName: String(row.residentName ?? 'Resident'),
            residentAddress: String(row.residentAddress ?? ''),
            serviceLabel: String(row.serviceName ?? 'Service'),
            providerName: sessionUser.name,
            startDate: String(row.startDate ?? '').slice(0, 10),
            scheduleGroups:
              groups && groups.length
                ? groups.map((g) => ({
                    days: g.days,
                    from: g.from,
                    to: g.to,
                    details: g.items.map((i) => `${i.productName}: ${i.quantity}`).join(', '),
                  }))
                : [{ days: expandDays(row.selectedDays), from: fallbackFrom, to: fallbackTo }],
            timestamp: new Date(row.createdAt ?? Date.now()),
            status: statusRaw === 'accepted' ? 'accepted' : statusRaw === 'rejected' ? 'rejected' : 'pending',
          });
        });
      } catch (error) {
        console.error('Unable to load provider service requests', error);
      }
    };
    void load();
    const timer = window.setInterval(load, 4000);
    const wake = () => {
      void load();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
    };
  }, [sessionUser, sendServiceRequest]);

  const allSubscriptions = community.subscriptions.map(subscriptionToUi);
  const scheduleClient = allSubscriptions.find((item) => item.id === scheduleClientId);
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

  const handleAccept = async (id) => {
    const req = pendingRequests.find((r) => r.id === id);
    try {
      await acceptServiceRequest(id); // DB-backed requests create their subscription in ASP.NET.
      if (req && !id.startsWith('db-')) setDynamicSubs((prev) => [...prev, makeSubscriptionFromRequest(req)]);
      if (req) toast.success(`Accepted: ${req.serviceLabel} for ${req.residentName}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not accept request');
    }
  };

  const handleReject = async (id) => {
    const req = pendingRequests.find((r) => r.id === id);
    try {
      await rejectServiceRequest(id);
      if (req) toast.error(`Declined: ${req.serviceLabel} request`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not reject request');
    }
  };

  const handleAddAlternate = () => {
    setOpenProfileAlternates(true);
    setActiveTab('profile');
  };

  const handleAcceptAlternate = async (id) => {
    try {
      await community.respondToAlternateInvitation(Number(id), 'ACCEPTED');
      setAlternateRequests((prev) => prev.filter((item) => item.id !== id));
      toast.success('Coworker invitation accepted');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invitation accept nahi hui');
    }
  };

  const handleRejectAlternate = async (id) => {
    try {
      await community.respondToAlternateInvitation(Number(id), 'REJECTED');
      setAlternateRequests((prev) => prev.filter((item) => item.id !== id));
      toast.success('Coworker invitation declined');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invitation reject nahi hui');
    }
  };

  const narrow = (node) => <div className="mx-auto h-full w-full max-w-3xl">{node}</div>;

  const renderContent = () => {
    if (showNotifications) {
      return (
        <VisitorNotifications
          totalRequests={notifCount}
          onBack={() => setShowNotifications(false)}
          pendingRequests={pendingRequests}
          alternateRequests={alternateRequests}
          sentInvitations={community.sentAlternateInvitations}
          coverageNotifications={community.coverageNotifications}
          coverageUserId={Number(sessionUser?.userId)}
          onCoverageAction={community.respondToCoverage}
          onCancelInvitation={community.cancelInvitation}
          onAcceptAlternate={handleAcceptAlternate}
          onRejectAlternate={handleRejectAlternate}
          onAccept={handleAccept}
          onReject={handleReject}
          databaseNotifications={community.notifications}
          onPaymentUpdated={() => community.reload(true)}
          onMarkDatabaseRead={(id) => void community.markRead(id)}
          onDismissDatabaseNotification={(id) => void community.dismiss(id)}
        />
      );
    }

    switch (activeTab) {
      case 'schedule':
        if (scheduleClient) {
          return narrow(<ResidentRecordDetail subscription={scheduleClient} onBack={() => setScheduleClientId(null)} onPaymentUpdated={() => community.reload(true)} />);
        }
        return (
          <>
            <VisitorSchedule
              alternates={liveAlternates}
              outOfStation={outOfStation}
              onOosChange={setOutOfStation}
              subscriptions={allSubscriptions}
              onViewClient={(subscription) => setScheduleClientId(subscription.id)}
              shifts={myShifts}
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
            selectedId={navSubId}
            onSelect={setNavSubId}
            visitorName={sessionUser?.name || 'Service Provider'}
            onNear={handleNear}
            onArrived={handleArrivedDelivery}
          />
        );
      case 'profile':
        return narrow(
          <VisitorProfile
            alternates={liveAlternates}
            onAlternatesChange={setAlternates}
            onLogout={onLogout}
            openAddAlternate={openProfileAlternates}
            onOpenAddAlternateDone={() => setOpenProfileAlternates(false)}
            onSaveAlternate={community.saveAlternate}
            onDeleteAlternate={community.deleteAlternate}
            onLoadNearbyProviders={community.loadNearbyProviders}
            onInviteProvider={community.inviteAlternate}
            invitationStatuses={community.invitationStatuses}
          />,
        );
      case 'activity':
        return <DeliveryActivity deliveries={community.deliveries} forVisitor />;
      case 'home':
      default:
        return (
          <VisitorHome
            shifts={visitorShifts}
            serviceName={serviceName}
            onOpenNotifications={() => setShowNotifications(true)}
            onLogout={onLogout}
            outOfStation={outOfStation}
            onCancelOos={handleCancelOos}
            notifCount={notifCount}
            onGoToSchedule={() => setActiveTab('schedule')}
            providerId={community.providerId}
            deliveries={community.deliveries}
            position={position}
            onNavigate={handleNavigate}
            onArrived={handleArrivedDelivery}
          />
        );
    }
  };

  return (
    <DashboardShell
      portalLabel="Service Provider"
      accent="teal"
      showingNotifications={showNotifications}
      items={NAV_ITEMS}
      activeId={showNotifications ? null : activeTab}
      onSelect={(id) => {
        setShowNotifications(false);
        setScheduleClientId(null);
        setActiveTab(id);
      }}
      title={showNotifications ? 'Notifications' : TITLES[activeTab]}
      user={{ name: sessionUser?.name || 'Service Provider', subtitle: serviceName || 'Service Provider' }}
      notifCount={notifCount}
      onOpenNotifications={() => setShowNotifications(true)}
      onLogout={onLogout}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={showNotifications ? 'notifications' : activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="h-full"
        >
          {renderContent()}
        </motion.div>
      </AnimatePresence>
    </DashboardShell>
  );
};
