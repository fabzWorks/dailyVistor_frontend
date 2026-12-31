import { CalendarDays, Clock, Home, MapPin, UserCircle2 } from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'activity', label: 'Activity', icon: Clock },
  { id: 'schedule', label: 'Schedule', icon: CalendarDays },
  { id: 'map', label: 'Map', icon: MapPin },
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
];

export const TITLES = {
  home: 'Home',
  activity: 'Activity',
  schedule: 'Service Management',
  map: 'Route map',
  profile: 'Profile',
  notifications: 'Notifications',
  tasks: 'Tasks',
};
