'use client';

// import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ServiceRequestNotif, VisitorShift } from '../../data/mock';
import type { SessionUser } from '../../lib/api';
import { api } from '../../lib/api';
import type { OutOfStationState } from '../resident/ResidentSchedule';

/* =========================================================================
   Shared state for the whole app.

   The resident side and the visitor side live on different pages
   (/resident and /visitor) but they talk to each other: a request sent by a
   resident shows up for the visitor, a visitor who is 10 minutes away
   triggers an alert for the resident, and a note written by the resident is
   shown (read-only) to the visitor. Keeping all of that in one provider in
   the root layout means it survives moving between pages.
   ========================================================================= */

export type Role = 'resident' | 'visitor' | null;

/** "Your visitor is about 10 minutes away" — created from the visitor's map. */
export interface ArrivalAlert {
  id: string;
  subscriptionId: string;
  residentId: string;
  jobId: string;
  visitorName: string;
  serviceLabel: string;
  etaMinutes: number;
  /** Where the visitor is actually heading (resident's home or a neighbour's). */
  destinationLabel: string;
  destinationAddress: string;
  toNeighbour: boolean;
  createdAt: Date;
}

/** A note the resident writes for the visitor. The visitor can only read it. */
export interface ResidentNote {
  text: string;
  updatedAt: Date;
}

interface AppStateValue {
  role: Role;
  setRole: (role: Role) => void;
  sessionUser: SessionUser | null;
  setSessionUser: (user: SessionUser | null) => void;
    /** true jab browser mein saved login padh liya gaya ho */
  ready: boolean;
  /** logout: state aur saved login dono saaf */
  logout: () => void;

  serviceRequests: ServiceRequestNotif[];
  sendServiceRequest: (req: ServiceRequestNotif) => void;
  acceptServiceRequest: (id: string) => void;
  rejectServiceRequest: (id: string) => void;

  visitorShifts: VisitorShift[];
  setVisitorShifts: (shifts: VisitorShift[]) => void;

  /** The resident's out-of-station choices, so the visitor can react to them. */
  residentOos: OutOfStationState;
  setResidentOos: (oos: OutOfStationState) => void;

  arrivalAlerts: ArrivalAlert[];
  /** Returns false when an alert for this stop was already sent today. */
  addArrivalAlert: (alert: Omit<ArrivalAlert, 'id' | 'createdAt'>) => boolean;

  /** Notes keyed by subscription id. */
  notes: Record<string, ResidentNote>;
  saveNote: (subscriptionId: string, text: string) => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside <AppStateProvider>');
  return ctx;
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [role, setRole] = useState<Role>(null);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequestNotif[]>([]);
  const [visitorShifts, setVisitorShifts] = useState<VisitorShift[]>([]);
  const [residentOos, setResidentOos] = useState<OutOfStationState>({
    active: false,
    selectedDates: [],
    serviceDecisions: [],
  });
  const [arrivalAlerts, setArrivalAlerts] = useState<ArrivalAlert[]>([]);
  const [sentKeys, setSentKeys] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, ResidentNote>>({});
    // ===== LOGIN YAAD RAKHNA (refresh par logout na ho) =====
  const STORAGE_KEY = 'dailyvisitor_session';
  const [ready, setReady] = useState(false);

  // 1) Page khulte hi saved login wapas lo
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.sessionUser && saved?.role) {
          setSessionUser(saved.sessionUser);
          setRole(saved.role);
          if (Array.isArray(saved.visitorShifts)) setVisitorShifts(saved.visitorShifts);
        }
      }
    } catch { /* kharab data ho to ignore */ }
    setReady(true);
  }, []);

  // 2) Jab bhi login / profile badle, usay save karo (logout par hata do)
  useEffect(() => {
    if (!ready) return;
    try {
      if (role && sessionUser) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ role, sessionUser, visitorShifts }));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch { /* storage band ho to ignore */ }
  }, [ready, role, sessionUser, visitorShifts]);

  // 3) Logout
  const logout = useCallback(() => {
    setRole(null);
    setSessionUser(null);
    setVisitorShifts([]);
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  }, []);

  const sendServiceRequest = useCallback((req: ServiceRequestNotif) => {
    setServiceRequests(prev => {
      const existing = prev.find(item => item.id === req.id);
      if (!existing) return [req, ...prev];
      if (existing.status === req.status) return prev;
      return prev.map(item => (item.id === req.id ? req : item));   // status changed in the database
    });
  }, []);

  const acceptServiceRequest = useCallback(async (id: string) => {
    if (id.startsWith('db-')) {
      const requestId = Number(id.slice(3));
      if (Number.isFinite(requestId)) await api(`/api/servicerequest/${requestId}/accept`, { method: 'POST' });
    }
    setServiceRequests(prev => prev.map(r => (r.id === id ? { ...r, status: 'accepted' } : r)));
  }, []);

  const rejectServiceRequest = useCallback(async (id: string) => {
    if (id.startsWith('db-')) {
      const requestId = Number(id.slice(3));
      if (Number.isFinite(requestId)) await api(`/api/servicerequest/${requestId}/reject`, { method: 'POST' });
    }
    setServiceRequests(prev => prev.map(r => (r.id === id ? { ...r, status: 'rejected' } : r)));
  }, []);

  const addArrivalAlert = useCallback(
    (alert: Omit<ArrivalAlert, 'id' | 'createdAt'>) => {
      // One alert per stop per day — the map can re-check ETA many times.
      const key = `${alert.subscriptionId}-${todayKey()}`;
      if (sentKeys.includes(key)) return false;
      setSentKeys(prev => [...prev, key]);
      setArrivalAlerts(prev => [
        { ...alert, id: `arrival-${Date.now()}`, createdAt: new Date() },
        ...prev,
      ]);
      return true;
    },
    [sentKeys]
  );

  const saveNote = useCallback((subscriptionId: string, text: string) => {
    setNotes(prev => {
      const next = { ...prev };
      if (text.trim()) next[subscriptionId] = { text: text.trim(), updatedAt: new Date() };
      else delete next[subscriptionId];
      return next;
    });
  }, []);

  const value = useMemo<AppStateValue>(
    () => ({
      role,
      setRole,
      sessionUser,
      setSessionUser,
      ready,
      logout,
      serviceRequests,
      sendServiceRequest,
      acceptServiceRequest,
      rejectServiceRequest,
      visitorShifts,
      setVisitorShifts,
      residentOos,
      setResidentOos,
      arrivalAlerts,
      addArrivalAlert,
      notes,
      saveNote,
    }),
    [
      role, sessionUser, ready, logout, serviceRequests, sendServiceRequest, acceptServiceRequest, rejectServiceRequest,
    
      visitorShifts, residentOos, arrivalAlerts, addArrivalAlert, notes, saveNote,
    ]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};
