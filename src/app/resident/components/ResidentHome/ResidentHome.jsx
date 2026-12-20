'use client';

import { formatAddress } from '../../../../lib/communityMappers';

// Components
import { ResidentHomeHeader } from '../ResidentHomeHeader/ResidentHomeHeader';
import { HomeOutOfStation } from '../HomeOutOfStation/HomeOutOfStation';
import { ResidentHomeDays, useResidentHomeDays } from '../ResidentHomeDays/ResidentHomeDays';
import { ResidentHomeDeliveries } from '../ResidentHomeDeliveries/ResidentHomeDeliveries';
import { ResidentVisitorDrawer } from '../ResidentVisitorDrawer/ResidentVisitorDrawer';

// Functions
import { useResidentHomeDeliveryClicks } from './residentHomeClicks';
import './ResidentHome.css';

export const ResidentHome = ({ sessionUser, profile,

  // Service Props
  subscriptions = [],
  deliveries = [],
  serviceDayChanges = [],
  onRequestService,
  onViewSubscription,
  onDeliveryAction,
  onSaveNote,

  // Out of Station Props
  outOfStation,
  onOutOfStationChange,
  onCancelOutOfStation,
  onOpenOosCalendar,

}) => {

  // ========== LOGIN USER START ==========

  const userId = sessionUser?.userId;

  const displayName = (profile?.name ?? sessionUser?.name ?? '').trim();

  const displayAddress = formatAddress(profile);

  // ========== LOGIN USER END ==========

  // ========== DAYS AND DELIVERIES START ==========

  const {
    weekDays,
    selectedIndex,
    setSelectedIndex,
    selectedDateKey,
    selectedDateText,
    selectedDay,
    isToday,
    isPast,
    activeSubscriptions,
    visibleDeliveries,
    getTimeRange,
    getProductText,

  } = useResidentHomeDays({
    residentId: userId,
    subscriptions,
    deliveries,
    serviceDayChanges,
  });

  // ========== DAYS AND DELIVERIES END ==========

  // ========== BUTTON FUNCTIONS START ==========

  const {
    selectedSubscription,
    closeDrawer,
    handleSubscriptionClick,
    handleChatClick,
    handleCallClick,
    handleApproveArrival,
    handleDeclineArrival,
    handleCancelOos,

  } = useResidentHomeDeliveryClicks({
    onViewSubscription,
    onDeliveryAction,
    onCancelOutOfStation,
    onOutOfStationChange,
  });

  // ========== BUTTON FUNCTIONS END ==========

  // ========== FRONTEND DESIGN START ==========

  return (
    <div className="resident-home-panel">

      {/* 1. USER NAME AND ADDRESS */}

      <ResidentHomeHeader
        displayName={displayName}
        displayAddress={displayAddress}
      />

      {/* 2. OUT OF STATION */}

      <HomeOutOfStation
        outOfStation={outOfStation}
        onOpenOosCalendar={onOpenOosCalendar}
        onCancelOos={handleCancelOos}
      />

      {/* 3. WEEK DAYS SELECTION */}

      <ResidentHomeDays
        weekDays={weekDays}
        selectedIndex={selectedIndex}
        onSelectDay={setSelectedIndex}
      />

      {/* 4. SERVICES AND DELIVERIES */}

      <ResidentHomeDeliveries

        // Date Information
        isPast={isPast}
        isToday={isToday}
        selectedDay={selectedDay}
        selectedDateKey={selectedDateKey}
        selectedDateText={selectedDateText}

        // Services Data
        visibleDeliveries={visibleDeliveries}
        activeSubscriptions={activeSubscriptions}
        outOfStation={outOfStation}

        // Product Information
        getProductText={getProductText}
        getTimeRange={getTimeRange}

        // Button Functions
        onRequestService={onRequestService}
        onSaveNote={onSaveNote}
        handleSubscriptionClick={handleSubscriptionClick}
        handleApproveArrival={handleApproveArrival}
        handleDeclineArrival={handleDeclineArrival}

      />

      {/* 5. VISITOR DETAILS POPUP */}

      <ResidentVisitorDrawer
        selectedSubscription={selectedSubscription}
        closeDrawer={closeDrawer}
        handleChatClick={handleChatClick}
        handleCallClick={handleCallClick}
      />

    </div>
  );

  // ========== FRONTEND DESIGN END ==========
};
