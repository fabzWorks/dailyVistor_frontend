'use client';

import { useEffect, useMemo, useRef } from 'react';

/** "2026-11-25T10:30:00" / Date / number -> milliseconds (0 when it cannot be read) */
export function toTime(value: unknown): number {
  if (value instanceof Date) return value.getTime() || 0;
  if (typeof value === 'number') return value;
  return Date.parse(String(value ?? '')) || 0;
}

const STORE_KEY = 'sv_notif_first_seen_v1';
const MAX_KEYS = 300;

function loadStore(): Record<string, number> {
  try { return JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}') as Record<string, number>; }
  catch { return {}; }
}

/**
 * Some cards (visitor arriving, request answered) have no created-at time in the database.
 * This remembers the moment this browser FIRST saw each card, so a brand-new card gets "now"
 * and is shown at the very top of the list, and keeps its place after a refresh.
 */
export function useFirstSeen(keys: string[]): Record<string, number> {
  const store = useRef<Record<string, number> | null>(null);
  if (store.current === null) store.current = typeof window === 'undefined' ? {} : loadStore();

  const signature = keys.join('|');
  const times = useMemo(() => {
    const out: Record<string, number> = {};
    const now = Date.now();
    keys.forEach((key, i) => {
      if (store.current![key] === undefined) store.current![key] = now + i; // +i keeps the arrival order stable
      out[key] = store.current![key];
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  useEffect(() => {
    try {
      const entries = Object.entries(store.current!).sort((a, b) => b[1] - a[1]).slice(0, MAX_KEYS);
      window.localStorage.setItem(STORE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch { /* storage full / blocked - ordering still works for this session */ }
  }, [signature]);

  return times;
}