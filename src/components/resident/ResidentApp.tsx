'use client';

import React, { useEffect, useState } from 'react';
import { Home, Clock, PlusCircle, CalendarDays, UserCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { ResidentHome } from './ResidentHome';
import { ResidentStatus } from './ResidentStatus';
import { ResidentSchedule } from './ResidentSchedule';
import { ResidentProfile } from './ResidentProfile';
import { ResidentNotifications } from './ResidentNotifications';
import { RequestService } from './RequestService';
import { ServiceDetailScreen } from './ServiceDetailScreen';
import { DashboardShell } from '../layout/DashboardShell';
import type { ShellNavItem } from '../layout/DashboardShell';
import { useAppState } from '../providers/AppState';
import type { Subscription, Neighbour } from '../../data/mock';

import { useCommunityData } from '../../lib/useCommunityData';
import { subscriptionToUi, alternateToResident } from '../../lib/communityMappers';

export type ResidentTab = 'home' | 'status' | 'schedule' | 'profile';

interface ResidentAppProps {
  onLogout: () => void;
}

const NAV_ITEMS: ShellNavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'status', label: 'Activity', icon: Clock },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
];

const TITLES: Record<ResidentTab, string> = {
  home: 'Home',
  status: 'Activity',
  schedule: 'My Schedule',
  profile: 'Profile',
};

export const ResidentApp: React.FC<ResidentAppProps> = ({ onLogout }) => {
  const {
    serviceRequests, sendServiceRequest, residentOos, setResidentOos, sessionUser,
  } = useAppState();
  const community = useCommunityData(sessionUser);
  useEffect(() => {
    const active = community.outOfStation.find(x => String(x.status).toUpperCase() === 'ACTIVE');
    if (!active) { setResidentOos({ active: false, selectedDates: [], serviceDecisions: [] }); return; }
    const dates: string[] = [];
    const cursor = new Date(`${String(active.startDate).slice(0,10)}T00:00:00`);
    const end = new Date(`${String(active.endDate).slice(0,10)}T00:00:00`);
    while (cursor <= end && dates.length < 90) { dates.push(`${cursor.getFullYear()}-${String(cursor.getMonth()+1).padStart(2,'0')}-${String(cursor.getDate()).padStart(2,'0')}`); cursor.setDate(cursor.getDate() + 1); }
    const decisionBySubscription = new Map<number, any>();
    community.outOfStationDecisions.forEach((row: any) => decisionBySubscription.set(Number(row.subscriptionId), row));
    const restoredDecisions = [...decisionBySubscription.values()].map((row: any) => {
      const sub = community.subscriptions.find(x => x.subscriptionId === Number(row.subscriptionId));
      const alt = community.alternates.find(x => x.alternateId === Number(row.alternateId));
      if (!sub) return null;
      const ui = subscriptionToUi(sub);
      return { subscriptionId: String(sub.subscriptionId), serviceType: ui.serviceType, visitorName: ui.visitorName, action: String(row.action).toUpperCase() === 'SKIP' ? 'skip' as const : 'alternate' as const, neighbourId: alt ? String(alt.alternateId) : null, neighbourName: alt?.name ?? null, neighbourPhone: alt?.phone ?? null, neighbourAddress: alt?.address ?? null, neighbourCoordinates: null };
    }).filter(Boolean) as import('./ResidentSchedule').ServiceDecision[];
    setResidentOos({ active: true, selectedDates: dates, serviceDecisions: restoredDecisions });
  }, [community.outOfStation, community.outOfStationDecisions, community.subscriptions, community.alternates, setResidentOos]);
  const saveResidentOos = async (dates: string[], decisions: import('./ResidentSchedule').ServiceDecision[] = []) => {
    if (!dates.length) throw new Error('Kam az kam aik date select karein.');
    const sorted = [...dates].sort();
    const serviceDecisions = sorted.flatMap(date => decisions.map(d => ({ subscriptionId: Number(d.subscriptionId), serviceDate: date, action: d.action === 'skip' ? 'SKIP' as const : 'ALTERNATE' as const, alternateId: d.neighbourId && /^\d+$/.test(d.neighbourId) ? Number(d.neighbourId) : null })));
    await community.saveOutOfStation({ startDate: sorted[0], endDate: sorted[sorted.length - 1], action: 'PAUSE', decisions: serviceDecisions });
  };
  const cancelResidentOos = async () => {
    const active = community.outOfStation.filter(x => String(x.status).toUpperCase() === 'ACTIVE');
    if (active.length) await Promise.all(active.map(x => community.cancelOut(x.oosId)));
    else throw new Error('Koi active Out of Station record nahi mila.');
  };

  const [activeTab, setActiveTab] = useState<ResidentTab>('home');
  const [showRequestFlow, setShowRequestFlow] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [selectedServiceType, setSelectedServiceType] = useState<string | null>(null);
  const [selectedSubscription, setSelectedSubscription] = useState<Subscription | null>(null);
  const [neighbours, setNeighbours] = useState<Neighbour[]>([]);
  const [openProfileAlternates, setOpenProfileAlternates] = useState(false);
  const alternateRequests = community.alternateInvitations.filter(i => i.inviteeId === sessionUser?.userId && i.status === 'PENDING').map(i => ({ id: String(i.invitationId), name: i.requesterName, phone: i.requesterPhone ?? '', address: '', location: 'Alternate invitation', createdAt: i.createdAt }));

  const responseNotifications = serviceRequests.filter(r => r.status !== 'pending');
  // visitors on the way / arrived today, straight from the database (the visitor's Navigate + "10 min" + "I am Arrived")
  const liveArrivals = community.deliveries.filter(d => ['ON_THE_WAY', 'ARRIVED'].includes(String(d.visitStatus).toUpperCase()));
  const liveSubscriptions = community.subscriptions.map(subscriptionToUi);
  const liveNeighbours = community.alternates.map(alternateToResident);
  const unreadCount = community.unreadCount + responseNotifications.length + alternateRequests.length + liveArrivals.length;

  const handleStartRequest = (serviceType?: string) => {
    setShowNotifications(false);
    setSelectedSubscription(null);
    if (serviceType) setSelectedServiceType(serviceType);
    setShowRequestFlow(true);
  };

  const handleSelectTab = (id: string) => {
    setShowNotifications(false);
    setShowRequestFlow(false);
    setSelectedSubscription(null);
    setActiveTab(id as ResidentTab);
  };

  const handleAddAlternate = () => {
    setOpenProfileAlternates(true);
    setActiveTab('profile');
  };

  const handleAcceptAlternate = (id: string) => { void community.respondToAlternateInvitation(Number(id), 'ACCEPTED').catch(e => toast.error(e instanceof Error ? e.message : 'Invitation accept nahi hui')); };
  const handleRejectAlternate = (id: string) => { void community.respondToAlternateInvitation(Number(id), 'REJECTED').catch(e => toast.error(e instanceof Error ? e.message : 'Invitation reject nahi hui')); };

  const homeProps = {
    onLogout,
    onRequestService: handleStartRequest,
    onViewSubscription: (s: Subscription) => setSelectedSubscription(s),
    outOfStation: residentOos,
    onOutOfStationChange: setResidentOos,
    onCancelOutOfStation: cancelResidentOos,
    onOpenNotifications: () => setShowNotifications(true),
    notifCount: unreadCount,
    onGoToSchedule: () => setActiveTab('schedule'),
    subscriptions: liveSubscriptions,
    deliveries: community.deliveries,
    onDeliveryAction: (id: number, status: 'APPROVED' | 'COMPLETED' | 'DECLINED') => { void community.updateDelivery(id, status); },
  };

  // Forms and detail pages read better in a centred column than edge to edge.
  const narrow = (node: React.ReactNode) => (
    <div className="mx-auto h-full w-full max-w-3xl">{node}</div>
  );

  const renderContent = () => {
    if (showNotifications) {
      return (
        <ResidentNotifications
          notifications={responseNotifications}
          alternateRequests={alternateRequests}
          arrivals={liveArrivals}
          onSaveNote={community.saveNote}
          onConfirmDelivery={id => community.updateDelivery(id, 'COMPLETED')}
          onAcceptAlternate={handleAcceptAlternate}
          onRejectAlternate={handleRejectAlternate}
          databaseNotifications={community.notifications}
          onMarkDatabaseRead={id => void community.markRead(id)}
          onDismissDatabaseNotification={id => void community.dismiss(id)}
          onBack={() => setShowNotifications(false)}
        />
      );
    }

    if (selectedSubscription) {
      return narrow(
        <ServiceDetailScreen
          subscription={selectedSubscription}
          onBack={() => setSelectedSubscription(null)}
        />
      );
    }

    if (showRequestFlow) {
      return narrow(
        <RequestService
          initialService={selectedServiceType}
          onSendRequest={sendServiceRequest}
          onClose={() => {
            setShowRequestFlow(false);
            setSelectedServiceType(null);
          }}
        />
      );
    }

    switch (activeTab) {
      case 'status':
        return narrow(
          <ResidentStatus
            deliveries={community.deliveries}
            onDeliveryAction={(id, status) => community.updateDelivery(id, status)}
          />
        );
      case 'schedule':
        return (
          <>
          <ResidentSchedule
            onViewSubscription={s => setSelectedSubscription(s)}
            outOfStation={residentOos}
            onOutOfStationChange={setResidentOos}
            neighbours={liveNeighbours}
            subscriptions={liveSubscriptions}
            onAddAlternate={handleAddAlternate}
            onSaveOutOfStation={saveResidentOos}
            onCancelOutOfStation={cancelResidentOos}
          />
          </>
        );
      case 'profile':
        return narrow(
          <ResidentProfile
            neighbours={liveNeighbours}
            onNeighboursChange={setNeighbours}
            servicesCount={liveSubscriptions.length}
            onLogout={onLogout}
            openAddAlternate={openProfileAlternates}
            onOpenAddAlternateDone={() => setOpenProfileAlternates(false)}
            onSaveAlternate={community.saveAlternate}
            onDeleteAlternate={community.deleteAlternate}
            nearbyResidents={community.nearbyResidents}
            onLoadNearbyResidents={community.loadNearbyResidents}
            onInviteAlternate={community.inviteAlternate}
          />
        );
      case 'home':
      default:
        return <ResidentHome {...homeProps} />;
    }
  };

  const pageKey = showNotifications
    ? 'notifications'
    : selectedSubscription
      ? 'detail'
      : showRequestFlow
        ? 'request'
        : activeTab;

  const title = showNotifications
    ? 'Notifications'
    : selectedSubscription
      ? 'Service details'
      : showRequestFlow
        ? 'Request a service'
        : TITLES[activeTab];

  return (
    <DashboardShell
      portalLabel="Resident"
      accent="blue"
      items={NAV_ITEMS}
      activeId={showNotifications || showRequestFlow || selectedSubscription ? null : activeTab}
      onSelect={handleSelectTab}
      title={title}
      user={{ name: sessionUser?.name || 'Resident', subtitle: 'Resident' }}
      notifCount={unreadCount}
      onOpenNotifications={() => {
        setShowRequestFlow(false);
        setSelectedSubscription(null);
        setShowNotifications(true);
      }}
      onLogout={onLogout}
      primaryAction={{ label: 'Request a service', icon: PlusCircle, onClick: () => handleStartRequest() }}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={pageKey}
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