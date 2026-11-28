'use client';

import React, { useEffect, useState } from 'react';
import { Home, CalendarDays, Briefcase, MapPin, UserCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { VisitorHome } from './HomeTab';
import { VisitorSchedule } from './ScheduleTab';
import { VisitorServices } from './ServicesTab';
import { VisitorMap } from './MapTab';
import { VisitorNotifications } from './NotificationsTab';
import { VisitorProfile } from './VisitorProfile';
import { DashboardShell } from '../layout/DashboardShell';
import type { ShellNavItem } from '../layout/DashboardShell';
import { useAppState } from '../providers/AppState';
import type { VisitorOosState } from './ScheduleTab';
import type { VisitorAlternate, Subscription, ServiceRequestNotif } from '../../data/mock';

import { toast } from 'sonner';
import { api, readProviderId, getProviderShifts } from '../../lib/api';
import { useFullProfile } from '../../lib/useFullProfile';
import type { VisitorShift } from '../../data/mock';
import { useCommunityData } from '../../lib/useCommunityData';
import { subscriptionToUi, alternateToProvider, parseGroups, expandDays } from '../../lib/communityMappers';
import type { DeliveryDto } from '../../lib/communityApi';

export type Tab = 'home' | 'schedule' | 'services' | 'map' | 'profile';

interface VisitorAppProps {
  onLogout: () => void;
}

const NAV_ITEMS: ShellNavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'services', label: 'Services', icon: Briefcase },
  { id: 'map', label: 'Map', icon: MapPin },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
];

const TITLES: Record<Tab, string> = {
  home: 'Home',
  schedule: 'Service Management',
  services: 'Services',
  map: 'Route map',
  profile: 'Profile',
};

function makeSubscriptionFromRequest(req: ServiceRequestNotif): Subscription {
  const firstGroup = req.scheduleGroups[0];
  const scheduleStr = req.scheduleGroups.flatMap(g => g.days).join(', ');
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
    visitorRating: 4.8,
    visitTime: firstGroup ? `${firstGroup.from}` : '07:00 AM',
    visitEndTime: firstGroup ? `${firstGroup.to}` : '08:00 AM',
  };
}

export const VisitorApp: React.FC<VisitorAppProps> = ({ onLogout }) => {
  const { serviceRequests, sendServiceRequest, acceptServiceRequest, rejectServiceRequest, visitorShifts, sessionUser } = useAppState();
  const community = useCommunityData(sessionUser);
  const { profile: myProfile } = useFullProfile(sessionUser?.userId);
  const serviceName = myProfile?.provider?.serviceName;

  // His real shifts (name, time, days) from the database - shown in Schedule > My Week
  const [myShifts, setMyShifts] = useState<VisitorShift[]>([]);
  useEffect(() => {
    if (!sessionUser?.userId || sessionUser.role !== 'PROVIDER') return;
    let cancelled = false;
    const load = () => getProviderShifts(sessionUser.userId)
      .then(rows => { if (!cancelled) setMyShifts(rows); })
      .catch(() => undefined);
    void load();
    const timer = window.setInterval(load, 30000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [sessionUser]);

  useEffect(() => {
    const incoming = community.alternateInvitations
      .filter(item => item.inviteeId === sessionUser?.userId && item.status === 'PENDING')
      .map(item => ({
        id: String(item.invitationId),
        name: item.requesterName,
        phone: item.requesterPhone || '',
        profession: 'Nearby provider',
        relationship: 'Alternate invitation',
        createdAt: item.createdAt,
      }));
    setAlternateRequests(incoming);
  }, [community.alternateInvitations, sessionUser?.userId]);
  useEffect(() => {
    const active = community.outOfStation.some(x => String(x.status).toUpperCase() === 'ACTIVE');
    setOutOfStation(current => current.active === active ? current : { active, decisions: [] });
  }, [community.outOfStation]);
  const saveProviderOos = async (date: string) => {
    await community.saveOutOfStation({ startDate: date, endDate: date, action: 'PAUSE' });
  };
  const cancelProviderOos = async () => {
    const active = community.outOfStation.filter(x => String(x.status).toUpperCase() === 'ACTIVE');
    if (active.length) await Promise.all(active.map(x => community.cancelOut(x.oosId)));
    else throw new Error('Koi active Out of Station record nahi mila.');
  };
  const pendingRequests = serviceRequests.filter(r => r.status === 'pending');

  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [showNotifications, setShowNotifications] = useState(false);
  const [outOfStation, setOutOfStation] = useState<VisitorOosState>({ active: false, decisions: [] });
  const [alternates, setAlternates] = useState<VisitorAlternate[]>([]);
  const [dynamicSubs, setDynamicSubs] = useState<Subscription[]>([]);
  const [openProfileAlternates, setOpenProfileAlternates] = useState(false);
  const [alternateRequests, setAlternateRequests] = useState<Array<VisitorAlternate & { createdAt?: string }>>([]);
  const [navSubId, setNavSubId] = useState<number | null>(null);

  // Navigate: the trip is saved in the backend, then the Map tab opens and GPS tracking starts by itself.
  const handleNavigate = async (d: DeliveryDto) => {
    await community.beginTrip(d.subscriptionId);
    setNavSubId(d.subscriptionId);
    setShowNotifications(false);
    setActiveTab('map');
  };
  // "I am Arrived": backend sets ARRIVED and notifies the resident, who confirms with OK.
  const handleArrivedDelivery = async (d: DeliveryDto) => { await community.updateDelivery(d.subscriptionId, 'ARRIVED'); };
  // 10 minutes away: backend notifies the resident (only once per delivery per day).
  const handleNear = (d: DeliveryDto, eta: number) => community.notifyNear(d.subscriptionId, eta);

  // Real requests for the signed-in provider (ASP.NET/MySQL). Checked every 4 seconds, so a new request shows up at once.
  useEffect(() => {
    if (!sessionUser?.userId || sessionUser.role !== 'PROVIDER') return;
    let cancelled = false;
    let providerId = 0;
    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        if (!providerId) providerId = readProviderId(await api<any>(`/api/serviceprovider/user/${sessionUser.userId}`));
        if (!providerId) return;
        const rows = await api<any[]>(`/api/servicerequest/provider/${providerId}`);
        if (cancelled) return;
        rows.forEach((row: any) => {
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
            scheduleGroups: groups && groups.length
              ? groups.map(g => ({ days: g.days, from: g.from, to: g.to, details: g.items.map(i => `${i.productName}: ${i.quantity}`).join(', ') }))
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
    const wake = () => { void load(); };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => { cancelled = true; window.clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake); };
  }, [sessionUser, sendServiceRequest]);

  const allSubscriptions = community.subscriptions.map(subscriptionToUi);
  const liveAlternates = community.alternates.map(alternateToProvider);
  const notifCount = community.unreadCount + pendingRequests.length + alternateRequests.length;

  const handleCancelOos = async () => {
    try { await cancelProviderOos(); setOutOfStation({ active: false, decisions: [] }); toast.success('Out of Station cancel ho gaya'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Cancel nahi ho saka'); }
  };

  const handleAccept = async (id: string) => {
    const req = pendingRequests.find(r => r.id === id);
    try {
      await acceptServiceRequest(id); // DB-backed requests create their subscription in ASP.NET.
      if (req && !id.startsWith('db-')) setDynamicSubs(prev => [...prev, makeSubscriptionFromRequest(req)]);
      if (req) toast.success(`Accepted: ${req.serviceLabel} for ${req.residentName}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not accept request');
    }
  };

  const handleReject = async (id: string) => {
    const req = pendingRequests.find(r => r.id === id);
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

  const handleAcceptAlternate = async (id: string) => {
    try {
      await community.respondToAlternateInvitation(Number(id), 'ACCEPTED');
      setAlternateRequests(prev => prev.filter(item => item.id !== id));
      toast.success('Alternate invitation accepted');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invitation accept nahi hui');
    }
  };

  const handleRejectAlternate = async (id: string) => {
    try {
      await community.respondToAlternateInvitation(Number(id), 'REJECTED');
      setAlternateRequests(prev => prev.filter(item => item.id !== id));
      toast.success('Alternate invitation declined');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invitation reject nahi hui');
    }
  };

  const narrow = (node: React.ReactNode) => (
    <div className="mx-auto h-full w-full max-w-3xl">{node}</div>
  );

  const renderContent = () => {
    if (showNotifications) {
      return (
        <VisitorNotifications
          onBack={() => setShowNotifications(false)}
          pendingRequests={pendingRequests}
          alternateRequests={alternateRequests}
          onAcceptAlternate={handleAcceptAlternate}
          onRejectAlternate={handleRejectAlternate}
          onAccept={handleAccept}
          onReject={handleReject}
          databaseNotifications={community.notifications}
          onMarkDatabaseRead={id => void community.markRead(id)}
          onDismissDatabaseNotification={id => void community.dismiss(id)}
        />
      );
    }

    switch (activeTab) {
      case 'schedule':
        return (
          <>
          <VisitorSchedule
            alternates={liveAlternates}
            outOfStation={outOfStation}
            onOosChange={setOutOfStation}
            subscriptions={allSubscriptions}
            shifts={myShifts}
            onAddAlternate={handleAddAlternate}
            onSaveOutOfStation={saveProviderOos}
            onCancelOutOfStation={cancelProviderOos}
          />
          </>
        );
      case 'services':
        return narrow(<VisitorServices />);
      case 'map':
        return (
          <VisitorMap
            deliveries={community.deliveries}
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
            nearbyProviders={community.nearbyProviders}
            onLoadNearbyProviders={community.loadNearbyProviders}
            onInviteProvider={community.inviteAlternate}
          />
        );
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
      items={NAV_ITEMS}
      activeId={showNotifications ? null : activeTab}
      onSelect={id => {
        setShowNotifications(false);
        setActiveTab(id as Tab);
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