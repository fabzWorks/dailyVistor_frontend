import { useEffect, useState } from 'react';
import { expandDays, deliveryRows } from '@/lib/communityMappers';
import { compareResidentDeliveryProgress, deliveryDateKey, deliveryPhase, time12 } from '@/lib/deliveryTime';
import { projectNow } from '@/lib/projectClock';
import { acceptedChangesOn, serviceDayGroup, serviceDayDate } from '@/lib/serviceDayChanges';
import axios from '@/lib/axios';
import { toast } from 'sonner';
import {
  Button,
  Initials,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/global/components';
import { MessageSquare, Phone } from 'lucide-react';
import { DayDeliveries } from './ResidentDeliveryCards';
import './ResidentHomeDeliveries.css';
export function ResidentHomeDeliveries({
  residentId, subscriptions = [], deliveries = [], serviceDayChanges = [], servicePauses = [],
  onRequestService, onViewSubscription, onDeliveryAction, onSaveNote, onOpenRating, outOfStation,
}) {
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
    residentId,
    subscriptions,
    deliveries,
    serviceDayChanges,
    servicePauses,
  });

  const {
    selectedSubscription,
    closeDrawer,
    handleSubscriptionClick,
    handleChatClick,
    handleCallClick,
    handleApproveArrival,
    handleDeclineArrival,
  } = useResidentHomeDeliveryClicks({
    onViewSubscription,
    onDeliveryAction,
  });

  return (
    <>
      {/* Child props go to ResidentHomeDays (ResidentHomeDeliveries.jsx). */}
      <ResidentHomeDays
        weekDays={weekDays}
        selectedIndex={selectedIndex}
        onSelectDay={setSelectedIndex}
      />

      {/* Child props go to DayDeliveries (ResidentHomeDeliveries.jsx). */}
      <DayDeliveries
        isPast={isPast}
        isToday={isToday}
        selectedDay={selectedDay}
        selectedDateKey={selectedDateKey}
        selectedDateText={selectedDateText}

        visibleDeliveries={visibleDeliveries}
        activeSubscriptions={activeSubscriptions}
        outOfStation={outOfStation}

        getProductText={getProductText}
        getTimeRange={getTimeRange}

        onRequestService={onRequestService}
        onSaveNote={onSaveNote}
        handleSubscriptionClick={handleSubscriptionClick}
        handleApproveArrival={handleApproveArrival}
        handleDeclineArrival={handleDeclineArrival}
        onOpenRating={onOpenRating}
      />

      {/* Child props go to ResidentVisitorDrawer (ResidentHomeDeliveries.jsx). */}
      <ResidentVisitorDrawer
        selectedSubscription={selectedSubscription}
        closeDrawer={closeDrawer}
        handleChatClick={handleChatClick}
        handleCallClick={handleCallClick}
      />
    </>
  );
}

const DAYS_STARTING_MONDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getWeekDates(monday) {
  const dates = [];
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + dayIndex);
    dates.push(date);
  }
  return dates;
}

function getScheduledDays(subscription) {
  if (!subscription.groups || subscription.groups.length === 0) {
    return expandDays(subscription.schedule);
  }

  const days = [];
  for (const group of subscription.groups) {
    for (const day of group.days) {
      days.push(day);
    }
  }
  return days;
}

function getStartTimeOnDate(date, timeText) {
  const match = timeText.match(/(\d+):(\d+)\s*(AM|PM)?/i);
  const startTime = new Date(date);
  if (!match) {
    startTime.setHours(0, 0, 0, 0);
    return startTime;
  }

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const period = match[3]?.toUpperCase();
  if (period === 'PM' && hours !== 12) {
    hours += 12;
  } else if (period === 'AM' && hours === 12) {
    hours = 0;
  }
  startTime.setHours(hours, minutes, 0, 0);
  return startTime;
}

function useResidentHomeDays({ residentId, subscriptions, deliveries, serviceDayChanges, servicePauses }) {
  const activeSubscriptions = [];
  for (const subscription of subscriptions) {
    if (subscription.status === 'Active') {
      activeSubscriptions.push(subscription);
    }
  }

  const now = projectNow();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const todayIndex = (todayStart.getDay() + 6) % 7;
  const monday = new Date(todayStart);
  monday.setDate(todayStart.getDate() - todayIndex);
  const weekDays = getWeekDates(monday);

  const [pickedIndex, setSelectedIndex] = useState(null);
  const selectedIndex = pickedIndex ?? todayIndex;
  const selectedDate = weekDays[selectedIndex];
  const selectedDateKey = deliveryDateKey(selectedDate);
  const selectedDay = DAYS_STARTING_MONDAY[selectedIndex];
  const isToday = selectedDate.getTime() === todayStart.getTime();
  const isPast = selectedDate.getTime() < todayStart.getTime();
  const selectedDateText = selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  const [pastRecords, setPastRecords] = useState({});
  useEffect(function loadPastDeliveries() {
    if (!residentId) {
      return;
    }

    let stopped = false;

    async function loadDeliveriesForDay(date) {
      try {
        const dateKey = deliveryDateKey(date);
        const records = await axios.get(`/attendance/resident/${residentId}`, { params: { date: dateKey } }).then(deliveryRows);
        if (!stopped) {
          setPastRecords(function saveDay(previousRecords) {
            return { ...previousRecords, [dateKey]: records };
          });
        }
      } catch {
      }
    }

    for (const date of weekDays) {
      if (date.getTime() < todayStart.getTime()) {
        loadDeliveriesForDay(date);
      }
    }

    return function stopLoadingPastDeliveries() {
      stopped = true;
    };
  }, [residentId, deliveryDateKey(monday), deliveries.length]);

  const changesOnDate = acceptedChangesOn(serviceDayChanges, selectedDateKey);
  const unscheduled = new Set(servicePauses.filter((period) => period.action === 'LATE'
    && serviceDayDate(period) === selectedDateKey).map((period) => String(period.subscriptionId)));
  function getScheduleForDay(subscription) {
    const change = changesOnDate.get(String(subscription.id));
    if (change) {
      return serviceDayGroup(change);
    }
    for (const group of subscription.groups ?? []) {
      if (group.days.includes(selectedDay)) {
        return group;
      }
    }
  }

  let records = [];
  if (isToday) {
    records = deliveries;
  } else if (isPast) {
    records = pastRecords[selectedDateKey];
  }

  const recordsBySubscription = new Map();
  for (const record of records ?? []) {
    recordsBySubscription.set(String(record.subscriptionId), record);
  }

  function getDeliveryStatus(subscription, delivery, schedule) {
    if (!records) {
      return 'LOADING';
    }
    return deliveryPhase({
      ...delivery,
      attendanceDate: selectedDateKey,
      visitTime: delivery?.visitTime ?? schedule?.from ?? subscription.visitTime,
      visitEndTime: delivery?.visitEndTime ?? schedule?.to ?? subscription.visitEndTime,
    }, now).toUpperCase();
  }

  const visibleDeliveries = [];
  for (const subscription of activeSubscriptions) {
    if (unscheduled.has(String(subscription.id))) continue;

    const days = getScheduledDays(subscription);
    const isScheduledDay = days.length === 0 || days.includes(selectedDay);
    const hasStarted = !subscription.startDate || subscription.startDate <= selectedDateKey;
    const hasApprovedChange = changesOnDate.has(String(subscription.id));
    if (hasApprovedChange || (isScheduledDay && hasStarted)) {
      const record = recordsBySubscription.get(subscription.id);
      const schedule = getScheduleForDay(subscription);
      const visit = getDeliveryStatus(subscription, record, schedule);
      const windowStart = getStartTimeOnDate(selectedDate, schedule?.from ?? subscription.visitTime);
      visibleDeliveries.push({ ...subscription, visit, record, windowStart });
    }
  }

  visibleDeliveries.sort(function compareDeliveries(first, second) {
    const progressOrder = compareResidentDeliveryProgress(
      { phase: first.visit, arrivedAt: first.record?.arrivedAt },
      { phase: second.visit, arrivedAt: second.record?.arrivedAt },
    );
    if (progressOrder !== 0) {
      return progressOrder;
    }
    return first.windowStart - second.windowStart;
  });

  function getTimeRange(delivery) {
    const schedule = getScheduleForDay(delivery);
    if (schedule) {
      return `${time12(schedule.from)} - ${time12(schedule.to)}`;
    }
    return `${delivery.visitTime} - ${delivery.visitEndTime}`;
  }

  function getProductText(delivery) {
    const schedule = getScheduleForDay(delivery);
    const productLines = [];
    for (const product of schedule?.items ?? []) {
      let productText = `${product.productName} - ${product.quantity}`;
      if (product.unit) {
        productText += ' ' + product.unit;
      }
      productLines.push(productText);
    }
    if (productLines.length > 0) {
      return productLines.join(', ');
    }
    return delivery.productDetails || '';
  }

  return {
    weekDays, selectedIndex, setSelectedIndex, selectedDateKey, selectedDateText, selectedDay, isToday, isPast,
    activeSubscriptions, visibleDeliveries, getTimeRange, getProductText,
  };
}

// Parent props come from ResidentHomeDeliveries (ResidentHomeDeliveries.jsx).
function ResidentHomeDays({ weekDays, selectedIndex, onSelectDay }) {
  return (
    <div className="resident-home-days-row">
      {weekDays.map((date, dayIndex) => (
        <button
          key={dayIndex}
          onClick={() => onSelectDay(dayIndex)}
          className={`resident-home-days-button ${
            selectedIndex === dayIndex ? 'resident-home-days-button-2' : 'resident-home-days-button-3'
          }`}
        >
          <span className="resident-home-days-label">{DAYS_STARTING_MONDAY[dayIndex]}</span>
          <span className="resident-home-days-label-2">{date.getDate()}</span>
        </button>
      ))}
    </div>
  );
}

function useResidentHomeDeliveryClicks({ onViewSubscription, onDeliveryAction }) {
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

  return {
    selectedSubscription,
    closeDrawer,
    handleSubscriptionClick,
    handleChatClick,
    handleCallClick,
    handleApproveArrival,
    handleDeclineArrival,
  };
}

// Parent props come from ResidentHomeDeliveries (ResidentHomeDeliveries.jsx).
// Parent props come from ResidentHomeDeliveries (ResidentHomeDeliveries.jsx).
function ResidentVisitorDrawer({ selectedSubscription, closeDrawer, handleChatClick, handleCallClick }) {
  return (
    // Child props go to Drawer (src/global/components/drawer/drawer.jsx).
    <Drawer open={!!selectedSubscription} onOpenChange={(open) => !open && closeDrawer()}>
        {/* Child props go to DrawerContent (src/global/components/drawer/drawer.jsx). */}
        <DrawerContent className="resident-visitor-drawer-drawercontent">
          {/* Child props go to DrawerHeader (src/global/components/drawer/drawer.jsx). */}
          <DrawerHeader className="resident-visitor-drawer-drawerheader">
            <div className="resident-visitor-drawer-row">
              {/* Child props go to Initials (src/global/components/common/common.jsx). */}
              <Initials name={selectedSubscription?.visitorName} className="resident-visitor-drawer-size-initials" />
              <div className="resident-visitor-drawer-panel">
                {/* Child props go to DrawerTitle (src/global/components/drawer/drawer.jsx). */}
                <DrawerTitle className="resident-visitor-drawer-drawertitle">{selectedSubscription?.visitorName}</DrawerTitle>
                {selectedSubscription?.visitorRatingCount > 0 && <p className="resident-delivery-card-rating">★ {selectedSubscription.visitorRating.toFixed(1)} / 5 average</p>}
                {/* Child props go to DrawerDescription (src/global/components/drawer/drawer.jsx). */}
                <DrawerDescription>{selectedSubscription?.serviceType}</DrawerDescription>
              </div>
              <div className="resident-visitor-drawer-row-2">
                <button
                  className="resident-visitor-drawer-button"
                  onClick={handleChatClick}
                >
                  {/* Child props go to MessageSquare (lucide-react). */}
                  <MessageSquare className="resident-visitor-drawer-size-messagesquare" />
                </button>
                <button
                  className="resident-visitor-drawer-button-2"
                  onClick={handleCallClick}
                >
                  {/* Child props go to Phone (lucide-react). */}
                  <Phone className="resident-visitor-drawer-size-messagesquare" />
                </button>
              </div>
            </div>
          </DrawerHeader>
          <div className="resident-visitor-drawer-panel-2">
            <div className="resident-visitor-drawer-panel-3">
              <p>
                Schedule: <span className="resident-visitor-drawer-label">{selectedSubscription?.schedule}</span>
              </p>
              <p>
                Service Time:{' '}
                <span className="resident-visitor-drawer-label">
                  {selectedSubscription?.visitTime} â€“ {selectedSubscription?.visitEndTime}
                </span>
              </p>
              <p>
                Address: <span className="resident-visitor-drawer-label">{selectedSubscription?.residentAddress}</span>
              </p>
            </div>
          </div>
          {/* Child props go to DrawerFooter (src/global/components/drawer/drawer.jsx). */}
          <DrawerFooter className="resident-visitor-drawer-drawerfooter">
            {/* Child props go to Button (src/global/components/common/common.jsx). */}
            <Button variant="outline" onClick={closeDrawer}>
              Close
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
  );
}


