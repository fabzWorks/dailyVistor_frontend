'use client';

import { useCallback, useEffect, useState } from 'react';
import { getFullProfile, type FullProfile } from './profileApi';

/** Loads the logged-in user's real profile from the backend (and lets a screen reload it after an edit). */
export function useFullProfile(userId?: number) {
  const [profile, setProfile] = useState<FullProfile | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try { setProfile(await getFullProfile(userId)); }
    catch { /* the header falls back to the session name */ }
    finally { setLoading(false); }
  }, [userId]);

  useEffect(() => { void reload(); }, [reload]);

  return { profile, loading, reload };
}

/** "House 12, F-7, Islamabad" - the address line to show under the name. */
export function formatAddress(profile: FullProfile | null): string {
  const a = profile?.address;
  if (!a) return '';
  const parts = [a.addressLine, a.area, a.city].map(p => (p ?? '').trim()).filter(Boolean);
  return parts.filter((p, i) => parts.indexOf(p) === i).join(', ');
}
