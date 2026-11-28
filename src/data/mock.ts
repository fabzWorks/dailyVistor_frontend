import { LucideIcon } from 'lucide-react';

export type UserRole = 'visitor' | 'resident';
export type JobStatus = 'completed' | 'current' | 'upcoming' | 'pending' | 'paused' | 'missed';
export type VisitorStatus = 'Available' | 'On Duty' | 'Busy';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Pending' | 'OutOfStation';

export interface Subscription {
  id: string;
  residentId: string;
  residentName: string;
  residentAddress: string;
  serviceType: string;
  startDate: string;
  schedule: string; // e.g., "Daily", "Mon-Fri"
  status: 'Active' | 'Paused' | 'Completed';
  lastPaymentDate?: string;
  nextPaymentDue?: string;
  monthlyRate: number;
  visitorId: string;
  visitorName: string;
  visitorRating: number;
  visitTime: string;    // e.g., "07:00 AM"
  visitEndTime: string; // e.g., "08:00 AM"
  /** Real data from the database (absent on demo data) */
  productDetails?: string;
  residentContact?: string;
  providerContact?: string;
  providerAddress?: string;
  /** Per-day details: which days, which time window and which products/quantities */
  groups?: ScheduleGroupInfo[];
}

export interface ScheduleGroupInfo {
  days: string[];                       // ['Mon','Wed']
  from: string;                         // '06:00'
  to: string;                           // '07:00'
  items: { productName: string; quantity: number }[];
}

export interface AttendanceRecord {
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  subscriptionId: string;
}

export interface Job {
  id: string;
  subscriptionId: string;
  title: string;
  residentName: string;
  address: string;
  startTime: string; // "09:00 AM"
  endTime: string;   // "10:00 AM"
  status: JobStatus;
  date: string; // YYYY-MM-DD
  coordinates?: { lat: number; lng: number };
  attendance?: AttendanceStatus;
  type?: string; // Legacy support
  feedback?: {
    rating: number;
    comment: string;
    tags: string[];
  };
}

export interface VisitorProfile {
  id: string;
  name: string;
  email: string;
  profession: string; // Single profession
  status: VisitorStatus;
  rating: number;
  totalJobs: number;
  geofence: { lat: number; lng: number }[]; // Polygon points
  activeSubscriptionId?: string; // If they are currently on a job
}

export interface ResidentProfile {
  id: string;
  name: string;
  address: string;
  coordinates: { lat: number; lng: number };
  outOfStation: {
    enabled: boolean;
    startDate?: string;
    endDate?: string;
  };
}

export interface Neighbour {
  id: string;
  name: string;
  phone: string;
  address: string;
  location: string; // descriptive, e.g. "Next door" or "House #44"
  coordinates?: { lat: number; lng: number }; // used by the visitor's map
}

export interface VisitorAlternate {
  id: string;
  name: string;
  phone: string;
  profession: string;
  relationship: string; // e.g. "Family", "Colleague"
}

export interface VisitorShift {
  id: string;
  label: string;
  from: string;
  to: string;
  /** Days of the week this shift works, short form: ['Mon', 'Tue', ...] */
  days?: string[];
}

export interface PaymentRecord {
  id: string;
  subscriptionId: string;
  visitorName: string;
  amount: number;
  date: string;
  status: 'Paid' | 'Pending' | 'Overdue';
  method: 'Cash' | 'Online';
  confirmedByVisitor: boolean;
}

export interface ServiceRequest {
    id: string;
    serviceType: string;
    date: string;
    time: string;
    status: 'pending' | 'accepted' | 'completed';
    visitorName?: string;
    residentName?: string;
}

export interface VisitorRates {
  milkPerLiter?: number;       // Rs. per litre
  cheesePerKg?: number;        // Rs. per kg
  gheePerKg?: number;          // Rs. per kg
  newspaperPerCopy?: number;   // Rs. per copy
  garbagePerKg?: number;       // Rs. per kg
}

export interface Visitor {
    id: string;
    name: string;
    profession: string;
    rating: number;
    distance: string;
    available: boolean;
    rates?: VisitorRates;
    /** Provider's real price list from the database */
    priceList?: { productName: string; unit: string; price: number }[];
    area?: string;
    estimatedMonthly?: number;
}

// Empty initial values: real records are loaded from the ASP.NET Core API.
// These exports remain only as TypeScript-compatible empty states for older UI components.
export const MOCK_VISITOR_PROFILE: VisitorProfile = {
  id: '', name: '', email: '', profession: '', status: 'Available', rating: 0,
  totalJobs: 0, geofence: [],
};
export const CURRENT_RESIDENT_ID = '';
export const CURRENT_USER = MOCK_VISITOR_PROFILE;
export const MOCK_RESIDENT_PROFILE: ResidentProfile = {
  id: '', name: '', address: '', coordinates: { lat: 0, lng: 0 },
  outOfStation: { enabled: false },
};
export const MOCK_SUBSCRIPTIONS: Subscription[] = [];
export const MOCK_ATTENDANCE: AttendanceRecord[] = [];
export const MOCK_JOBS: Job[] = [];
export const MOCK_PAYMENTS: PaymentRecord[] = [];
export const MOCK_VISITORS: Visitor[] = [];
export const MOCK_NEIGHBOURS: Neighbour[] = [];
export const MOCK_VISITOR_ALTERNATES: VisitorAlternate[] = [];
export const MOCK_VISITOR_SHIFTS: VisitorShift[] = [];
export const MOCK_REQUESTS: ServiceRequest[] = [];

// Cross-app request shape shared by the resident and visitor interfaces.
export interface ServiceRequestNotif {
  id: string;
  residentName: string;
  residentAddress: string;
  serviceLabel: string;
  providerName: string;
  startDate: string;
  scheduleGroups: Array<{ days: string[]; from: string; to: string; details?: string }>;
  timestamp: Date;
  status: 'pending' | 'accepted' | 'rejected';
}
