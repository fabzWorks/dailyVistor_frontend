'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearSession, readSession, saveSession } from './session';
import { useProjectClockReady } from './useProjectClock';
import axios from './axios';

export function usePortalAccess(expectedRole) {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const clockReady = useProjectClockReady();

  useEffect(function checkSession() {
    const saved = readSession();
    if (saved?.role === expectedRole) {
      setSession(saved);
    } else {
      router.replace('/');
    }
  }, [expectedRole, router]);

  function updateSessionUser(sessionUser) {
    const updatedSession = { ...session, sessionUser };
    saveSession(updatedSession);
    setSession(updatedSession);
  }

  async function logoutAndReturnHome() {
    clearSession();
    setSession(null);
    await axios.post('/auth/logout', null, { timeout: 2000 }).catch(() => {});
    router.replace('/');
  }

  return {
    canAccess: session?.role === expectedRole && clockReady,
    sessionUser: session?.sessionUser,
    visitorShifts: session?.visitorShifts ?? [],
    onUserChange: updateSessionUser,
    onLogout: logoutAndReturnHome,
  };
}
