import { CalendarDays, Clock, Home, UserCircle2 } from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'status', label: 'Activity', icon: Clock },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
];

export const TITLES = {
  home: 'Home',
  status: 'Activity',
  schedule: 'My Schedule',
  profile: 'Profile',
  notifications: 'Notifications',
  detail: 'Service details',
  request: 'Request a service',
};
