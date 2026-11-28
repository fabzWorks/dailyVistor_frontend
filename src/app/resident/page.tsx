'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ResidentApp } from '../../components/resident/ResidentApp';
import { useAppState } from '../../components/providers/AppState';

export default function ResidentPage() {
  const router = useRouter();
  const { role, ready, logout } = useAppState();

  // Saved login padhne ke baad hi check karo, warna refresh par foran login par bhej deta
  useEffect(() => {
    if (ready && role !== 'resident') router.replace('/');
  }, [ready, role, router]);

  if (!ready || role !== 'resident') return null;

  return (
    <ResidentApp
      onLogout={() => {
        logout();
        router.push('/');
      }}
    />
  );
}