import { useState } from 'react';
import { toast } from 'sonner';

export function createResidentHomeClicks({
  setActiveTab,
  setOpenOosCalendar,
  setShowRequestFlow,
  setShowNotifications,
  setSelectedServiceType,
  setSelectedSubscriptionId,
  setOpenProfileAlternates,
}) {
  function onSelectTab(tabId) {
    setShowNotifications(false);
    setShowRequestFlow(false);
    setSelectedSubscriptionId(null);
    setOpenOosCalendar(false);
    setActiveTab(tabId);
  }

  function onOpenNotifications() {
    setShowRequestFlow(false);
    setSelectedSubscriptionId(null);
    setShowNotifications(true);
  }

  function onOpenOosCalendar() {
    setOpenOosCalendar(true);
    setActiveTab('schedule');
  }

  function onViewSubscription(subscription) {
    setSelectedSubscriptionId(subscription.id);
  }

  function onStartRequest(serviceType) {
    setShowNotifications(false);
    setSelectedSubscriptionId(null);
    if (serviceType) setSelectedServiceType(serviceType);
    setShowRequestFlow(true);
  }

  function onAddAlternate() {
    setOpenProfileAlternates(true);
    setActiveTab('profile');
  }

  return { onSelectTab, onOpenNotifications, onOpenOosCalendar, onViewSubscription, onStartRequest, onAddAlternate };
}

export function useResidentHomeDeliveryClicks({ onViewSubscription, onDeliveryAction, onCancelOutOfStation, onOutOfStationChange }) {
  const [selectedSubscription, setSelectedSubscription] = useState(null);

  function closeDrawer() {
    setSelectedSubscription(null);
  }

  function handleSubscriptionClick(subscription) {
    if (onViewSubscription) onViewSubscription(subscription);
    else setSelectedSubscription(subscription);
  }

  function handleChatClick() {
    toast.info(`Opening chat with ${selectedSubscription?.visitorName}...`);
  }

  function handleCallClick() {
    toast.info(`Calling ${selectedSubscription?.visitorName}...`);
  }

  async function handleApproveArrival(delivery, event) {
    event.stopPropagation();
    try {
      await onDeliveryAction?.(Number(delivery.id), 'APPROVED');
      toast.success(`Delivery completed. Attendance marked for ${delivery.visitorName}.`, { duration: 3000 });
    } catch (error) {
      toast.error(error.message);
    }
  }

  async function handleDeclineArrival(delivery, event) {
    event.stopPropagation();
    try {
      await onDeliveryAction?.(Number(delivery.id), 'DECLINED');
      toast.success(`Arrival declined for ${delivery.visitorName}.`);
    } catch (error) {
      toast.error(error.message);
    }
  }

  async function handleCancelOos() {
    try {
      if (onCancelOutOfStation) await onCancelOutOfStation();
      onOutOfStationChange({ active: false, selectedDates: [], serviceDecisions: [] });
      toast.success('Out of Station cancelled. Services resumed.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Cancel nahi ho saka');
    }
  }

  return {
    selectedSubscription,
    closeDrawer,
    handleSubscriptionClick,
    handleChatClick,
    handleCallClick,
    handleApproveArrival,
    handleDeclineArrival,
    handleCancelOos,
  };
}
