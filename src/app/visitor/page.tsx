'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { VisitorApp } from '../../components/visitor/VisitorApp';
import { useAppState } from '../../components/providers/AppState';

export default function VisitorPage() {
  const router = useRouter();
  const { role, ready, logout } = useAppState();

  useEffect(() => {
    if (ready && role !== 'visitor') router.replace('/');
  }, [ready, role, router]);

  if (!ready || role !== 'visitor') return null;

  return (
    <VisitorApp
      onLogout={() => {
        logout();
        router.push('/');
      }}
    />
  );
}