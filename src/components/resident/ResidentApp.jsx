'use client';

import React, { useEffect, useState } from 'react';
import { Home, Clock, PlusCircle, CalendarDays, UserCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { ResidentHome } from '@/components/resident/ResidentHome';
import { DeliveryActivity } from '@/components/shared/DeliveryActivity';
import { deliveryPhase } from '@/utils/deliveryTime';
import { ResidentSchedule } from '@/components/resident/ResidentSchedule';
import { ResidentProfile } from '@/components/resident/ResidentProfile';
import { ResidentNotifications } from '@/components/resident/ResidentNotifications';
import { RequestService } from '@/components/resident/RequestService';
import { ServiceDetailScreen } from '@/components/resident/ServiceDetailScreen';
import { DashboardShell } from '@/components/layout/DashboardShell';

import { useAppState } from '@/context/AppState';

import { useCommunityData } from '@/hooks/useCommunityData';
import { subscriptionToUi, alternateToResident } from '@/utils/communityMappers';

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
  profile: 'Profile',
};

export const ResidentApp = ({ onLogout }) => {
  const { serviceRequests, sendServiceRequest, residentOos, setResidentOos, sessionUser } = useAppState();
  const community = useCommunityData(sessionUser);
  useEffect(() => {
    const active = community.outOfStation.find((x) => String(x.status).toUpperCase() === 'ACTIVE');
    if (!active) {
      setResidentOos({ active: false, selectedDates: [], serviceDecisions: [] });
      return;
    }
    const dates = [];
    const cursor = new Date(`${String(active.startDate).slice(0, 10)}T00:00:00`);
    const end = new Date(`${String(active.endDate).slice(0, 10)}T00:00:00`);
    while (cursor <= end && dates.length < 90) {
      dates.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`);
      cursor.setDate(cursor.getDate() + 1);
    }
    const restoredDecisions = community.outOfStationDecisions
      .filter((row) => row.oosId === active.oosId)
      .map((row) => {
        const sub = community.subscriptions.find((x) => x.subscriptionId === Number(row.subscriptionId));
        const alt = community.alternates.find((x) => x.alternateId === Number(row.alternateId));
        if (!sub) return null;
        const ui = subscriptionToUi(sub);
        return {
          subscriptionId: String(sub.subscriptionId),
          date: String(row.serviceDate).slice(0, 10),
          coverageStatus: row.coverageStatus,
          serviceType: ui.serviceType,
          visitorName: ui.visitorName,
          action: String(row.action).toUpperCase() === 'SKIP' ? 'skip' : 'alternate',
          neighbourId: alt ? String(alt.alternateId) : null,
          neighbourName: alt?.name ?? null,
          neighbourPhone: alt?.phone ?? null,
          neighbourAddress: alt?.address ?? null,
          neighbourCoordinates: null,
        };
      })
      .filter(Boolean);
    setResidentOos({ active: true, selectedDates: dates, serviceDecisions: restoredDecisions });
  }, [community.outOfStation, community.outOfStationDecisions, community.subscriptions, community.alternates, setResidentOos]);
  const saveResidentOos = async (dates, decisions = []) => {
    if (!dates.length) throw new Error('Kam az kam aik date select karein.');
    const sorted = [...dates].sort();
    const serviceDecisions = decisions.map((d) => ({
      subscriptionId: Number(d.subscriptionId),
      serviceDate: d.date,
      action: d.action === 'skip' ? 'SKIP' : 'ALTERNATE',
      alternateId: d.neighbourId ? Number(d.neighbourId) : null,
    }));
    await community.saveOutOfStation({
      startDate: sorted[0],
      endDate: sorted[sorted.length - 1],
      action: 'PAUSE',
      decisions: serviceDecisions,
    });
  };
  const cancelResidentOos = async () => {
    const active = community.outOfStation.filter((x) => String(x.status).toUpperCase() === 'ACTIVE');
    if (active.length) await Promise.all(active.map((x) => community.cancelOut(x.oosId)));
    else throw new Error('Koi active Out of Station record nahi mila.');
  };

  const [activeTab, setActiveTab] = useState('home');
  const [showRequestFlow, setShowRequestFlow] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [selectedServiceType, setSelectedServiceType] = useState(null);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState(null);
  const [neighbours, setNeighbours] = useState([]);
  const [openProfileAlternates, setOpenProfileAlternates] = useState(false);
  const alternateRequests = community.alternateInvitations
    .filter((i) => i.inviteeId === sessionUser?.userId && i.status === 'PENDING')
    .map((i) => ({
      id: String(i.invitationId),
      name: i.requesterName,
      address: i.requesterLocation,
      createdAt: i.createdAt,
    }));

  const responseNotifications = serviceRequests.filter((r) => r.status !== 'pending' && !r.id.startsWith('db-'));
  // visitors on the way / arrived today, straight from the database (the visitor's Navigate + "10 min" + "I am Arrived")
  const now = new Date();
  const liveArrivals = community.deliveries.filter((d) => ['on_the_way', 'arrived'].includes(deliveryPhase(d, now)));
  const liveSubscriptions = community.subscriptions.map(subscriptionToUi);
  const selectedSubscription = liveSubscriptions.find((item) => item.id === selectedSubscriptionId);
  const liveNeighbours = community.alternates.map(alternateToResident);
  const unreadCount = community.unreadCount + responseNotifications.length + alternateRequests.length + liveArrivals.length + community.pendingCoverageCount;

  const handleStartRequest = (serviceType) => {
    setShowNotifications(false);
    setSelectedSubscriptionId(null);
    if (serviceType) setSelectedServiceType(serviceType);
    setShowRequestFlow(true);
  };

  const handleSelectTab = (id) => {
    setShowNotifications(false);
    setShowRequestFlow(false);
    setSelectedSubscriptionId(null);
    setActiveTab(id);
  };

  const handleAddAlternate = () => {
    setOpenProfileAlternates(true);
    setActiveTab('profile');
  };

  const handleAcceptAlternate = async (id) => {
    try {
      await community.respondToAlternateInvitation(Number(id), 'ACCEPTED');
      toast.success('Alternate invitation accepted');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invitation accept nahi hui');
    }
  };
  const handleRejectAlternate = async (id) => {
    try {
      await community.respondToAlternateInvitation(Number(id), 'REJECTED');
      toast.success('Alternate invitation rejected');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invitation reject nahi hui');
    }
  };

  const homeProps = {
    onLogout,
    onRequestService: handleStartRequest,
    onViewSubscription: (s) => setSelectedSubscriptionId(s.id),
    outOfStation: residentOos,
    onOutOfStationChange: setResidentOos,
    onCancelOutOfStation: cancelResidentOos,
    onOpenNotifications: () => setShowNotifications(true),
    notifCount: unreadCount,
    onGoToSchedule: () => setActiveTab('schedule'),
    subscriptions: liveSubscriptions,
    deliveries: community.deliveries,
    onSaveNote: community.saveNote,
    onDeliveryAction: community.updateDelivery,
  };

  // Forms and detail pages read better in a centred column than edge to edge.
  const narrow = (node) => <div className="mx-auto h-full w-full max-w-3xl">{node}</div>;

  const renderContent = () => {
    if (showNotifications) {
      return (
        <ResidentNotifications
          totalNotifications={unreadCount}
          notifications={responseNotifications}
          alternateRequests={alternateRequests}
          sentInvitations={community.sentAlternateInvitations}
          coverageNotifications={community.coverageNotifications}
          coverageUserId={Number(sessionUser?.userId)}
          onCoverageAction={community.respondToCoverage}
          onCancelInvitation={community.cancelInvitation}
          arrivals={liveArrivals}
          onSaveNote={community.saveNote}
          onConfirmDelivery={(id) => community.updateDelivery(id, 'COMPLETED')}
          onAcceptAlternate={handleAcceptAlternate}
          onRejectAlternate={handleRejectAlternate}
          databaseNotifications={community.notifications}
          onPaymentUpdated={() => community.reload(true)}
          onMarkDatabaseRead={(id) => void community.markRead(id)}
          onDismissDatabaseNotification={(id) => void community.dismiss(id)}
          onBack={() => setShowNotifications(false)}
        />
      );
    }

    if (selectedSubscription) {
      return narrow(
        <ServiceDetailScreen subscription={selectedSubscription} onBack={() => setSelectedSubscriptionId(null)} onPaymentUpdated={() => community.reload(true)} />,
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
        />,
      );
    }

    switch (activeTab) {
      case 'status':
        return narrow(<DeliveryActivity deliveries={community.deliveries} />);
      case 'schedule':
        return (
          <>
            <ResidentSchedule
              onViewSubscription={(s) => setSelectedSubscriptionId(s.id)}
              outOfStation={residentOos}
              onOutOfStationChange={setResidentOos}
              neighbours={liveNeighbours}
              subscriptions={liveSubscriptions}
              deliveries={community.deliveries}
              onAddAlternate={handleAddAlternate}
              onSaveOutOfStation={saveResidentOos}
              assignments={community.assignedCoverage}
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
            onLoadNearbyResidents={community.loadNearbyResidents}
            onInviteAlternate={community.inviteAlternate}
            invitationStatuses={community.invitationStatuses}
          />,
        );
      case 'home':
      default:
        return <ResidentHome {...homeProps} />;
    }
  };

  const pageKey = showNotifications ? 'notifications' : selectedSubscription ? 'detail' : showRequestFlow ? 'request' : activeTab;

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
      showingNotifications={showNotifications}
      items={NAV_ITEMS}
      activeId={showNotifications || showRequestFlow || selectedSubscription ? null : activeTab}
      onSelect={handleSelectTab}
      title={title}
      user={{ name: sessionUser?.name || 'Resident', subtitle: 'Resident' }}
      notifCount={unreadCount}
      onOpenNotifications={() => {
        setShowRequestFlow(false);
        setSelectedSubscriptionId(null);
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
