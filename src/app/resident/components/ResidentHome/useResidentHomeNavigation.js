import { useCallback, useState } from 'react';
import { CalendarDays, Clock, Home, UserCircle2 } from 'lucide-react';
import { createResidentHomeClicks } from './residentHomeClicks';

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
  notifications: 'Notifications',
  detail: 'Service details',
  request: 'Request a service',
};

export function useResidentHomeNavigation(subscriptions) {
  const [activeTab, setActiveTab] = useState('home');
  const [openOosCalendar, setOpenOosCalendar] = useState(false);
  const [showRequestFlow, setShowRequestFlow] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [selectedServiceType, setSelectedServiceType] = useState(null);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState(null);
  const [openProfileAlternates, setOpenProfileAlternates] = useState(false);

  const selectedSubscription = subscriptions.find((item) => item.id === selectedSubscriptionId);
  let screen = activeTab;
  if (showNotifications) screen = 'notifications';
  else if (selectedSubscription) screen = 'detail';
  else if (showRequestFlow) screen = 'request';

  const clicks = createResidentHomeClicks({
    setActiveTab,
    setOpenOosCalendar,
    setShowRequestFlow,
    setShowNotifications,
    setSelectedServiceType,
    setSelectedSubscriptionId,
    setOpenProfileAlternates,
  });

  const closeRequest = useCallback(() => {
    setShowRequestFlow(false);
    setSelectedServiceType(null);
  }, []);

  return {
    items: NAV_ITEMS,
    title: TITLES[screen],
    screen,
    highlightedTab: screen === activeTab ? activeTab : null,
    showNotifications,
    openOosCalendar,
    openProfileAlternates,
    selectedServiceType,
    selectedSubscription,
    closeNotifications: () => setShowNotifications(false),
    closeSubscription: () => setSelectedSubscriptionId(null),
    closeRequest,
    onOosCalendarOpened: () => setOpenOosCalendar(false),
    onOpenAddAlternateDone: () => setOpenProfileAlternates(false),
    ...clicks,
  };
}
