'use client';

// import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { acceptRequest, rejectRequest } from '@/services/communityService';

/* =========================================================================
   Shared state for the whole app.

   The resident side and the visitor side live on different pages
   (/resident and /visitor) but they talk to each other: a request sent by a
   resident shows up for the visitor, a visitor who is 10 minutes away
   triggers an alert for the resident, and a note written by the resident is
   shown (read-only) to the visitor. Keeping all of that in one provider in
   the root layout means it survives moving between pages.
   ========================================================================= */

const AppStateContext = createContext(null);
const STORAGE_KEY = 'dailyvisitor_session';

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside <AppStateProvider>');
  return ctx;
}

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const AppStateProvider = ({ children }) => {
  const [role, setRole] = useState(null);
  const [sessionUser, setSessionUser] = useState(null);
  const [serviceRequests, setServiceRequests] = useState([]);
  const [visitorShifts, setVisitorShifts] = useState([]);
  const [residentOos, setResidentOos] = useState({
    active: false,
    selectedDates: [],
    serviceDecisions: [],
  });
  const [arrivalAlerts, setArrivalAlerts] = useState([]);
  const [sentKeys, setSentKeys] = useState([]);
  const [notes, setNotes] = useState({});
  const [ready, setReady] = useState(false);

  // Restore this tab's login on refresh.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.sessionUser && saved?.role) {
          setSessionUser(saved.sessionUser);
          setRole(saved.role);
          if (Array.isArray(saved.visitorShifts)) setVisitorShifts(saved.visitorShifts);
        }
      }
    } catch {
      /* kharab data ho to ignore */
    }
    try {
      // Remove the old browser-wide session so a new tab starts signed out.
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    setReady(true);
  }, []);

  // Keep profile and shift changes available after a refresh in this tab.
  useEffect(() => {
    if (!ready) return;
    try {
      if (role && sessionUser) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ role, sessionUser, visitorShifts }));
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      /* storage band ho to ignore */
    }
  }, [ready, role, sessionUser, visitorShifts]);

  const logout = useCallback(() => {
    setRole(null);
    setSessionUser(null);
    setVisitorShifts([]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  const sendServiceRequest = useCallback((req) => {
    setServiceRequests((prev) => {
      const existing = prev.find((item) => item.id === req.id);
      if (!existing) return [req, ...prev];
      if (existing.status === req.status) return prev;
      return prev.map((item) => (item.id === req.id ? req : item)); // status changed in the database
    });
  }, []);

  const acceptServiceRequest = useCallback(async (id) => {
    if (id.startsWith('db-')) {
      const requestId = Number(id.slice(3));
      if (Number.isFinite(requestId)) await acceptRequest(requestId);
    }
    setServiceRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'accepted' } : r)));
  }, []);

  const rejectServiceRequest = useCallback(async (id) => {
    if (id.startsWith('db-')) {
      const requestId = Number(id.slice(3));
      if (Number.isFinite(requestId)) await rejectRequest(requestId);
    }
    setServiceRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'rejected' } : r)));
  }, []);

  const addArrivalAlert = useCallback(
    (alert) => {
      // One alert per stop per day — the map can re-check ETA many times.
      const key = `${alert.subscriptionId}-${todayKey()}`;
      if (sentKeys.includes(key)) return false;
      setSentKeys((prev) => [...prev, key]);
      setArrivalAlerts((prev) => [{ ...alert, id: `arrival-${Date.now()}`, createdAt: new Date() }, ...prev]);
      return true;
    },
    [sentKeys],
  );

  const saveNote = useCallback((subscriptionId, text) => {
    setNotes((prev) => {
      const next = { ...prev };
      if (text.trim()) next[subscriptionId] = { text: text.trim(), updatedAt: new Date() };
      else delete next[subscriptionId];
      return next;
    });
  }, []);

  const value = useMemo(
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
      role,
      sessionUser,
      ready,
      logout,
      serviceRequests,
      sendServiceRequest,
      acceptServiceRequest,
      rejectServiceRequest,

      visitorShifts,
      residentOos,
      arrivalAlerts,
      addArrivalAlert,
      notes,
      saveNote,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};
