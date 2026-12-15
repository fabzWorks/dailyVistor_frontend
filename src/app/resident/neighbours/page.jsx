
'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { useAppState } from '@/context/AppState';
import { ResidentNeighbours } from '@/components/resident/ResidentNeighbours';

export default function NeighboursPage() {
  const router = useRouter();
  const { role, ready } = useAppState();

  useEffect(() => {
    if (ready && role?.toUpperCase() !== 'RESIDENT') {
      router.replace('/');
    }
  }, [ready, role, router]);

  if (!ready || role?.toUpperCase() !== 'RESIDENT') {
    return null;
  }

  return (
    <main className="min-h-screen bg-gray-50 py-6">
      <ResidentNeighbours />
    </main>
  );
}
