'use client';

import React, { useState ,useEffect} from 'react';
import { useRouter } from 'next/navigation';
import { LandingScreen } from '../components/auth/LandingScreen';
import { UnifiedLogin } from '../components/auth/UnifiedLogin';
import { UnifiedSignup } from '../components/auth/UnifiedSignup';
import { useAppState } from '../components/providers/AppState';
import type { SessionUser } from '../lib/api';
import type { VisitorShift } from '../data/mock';

type Screen = 'landing' | 'login' | 'signup';

/**
 * Entry page. Shows one of three separate screens:
 *   LandingScreen  - logo + "Log In" / "Create Account"
 *   UnifiedLogin   - login for residents AND visitors (the database decides the role)
 *   UnifiedSignup  - sign-up for residents AND visitors
 * After a successful login / signup the user is sent to /resident or /visitor.
 */
export default function LoginPage() {
  const router = useRouter();
  const { setRole, setVisitorShifts, setSessionUser,role,ready } = useAppState();
  const [screen, setScreen] = useState<Screen>('landing');
    // Pehle se logged in ho to login screen dikhane ki zaroorat nahi
  useEffect(() => {
    if (!ready) return;
    if (role === 'resident') router.replace('/resident');
    else if (role === 'visitor') router.replace('/visitor');
  }, [ready, role, router]);

  const openVisitor = (user: SessionUser, shifts?: VisitorShift[]) => {
    setSessionUser(user);
    if (shifts?.length) setVisitorShifts(shifts);
    setRole('visitor');
    router.push('/visitor');
  };

  const openResident = (user: SessionUser) => {
    setSessionUser(user);
    setRole('resident');
    router.push('/resident');
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 sm:p-8">
      <div className="relative h-screen w-full max-w-xl overflow-hidden bg-white shadow-2xl sm:h-[min(820px,92vh)] sm:rounded-3xl">
        {screen === 'landing' && (
          <LandingScreen onLogin={() => setScreen('login')} onSignup={() => setScreen('signup')} />
        )}
        {screen === 'login' && (
          <UnifiedLogin
            onLoginAsVisitor={openVisitor}
            onLoginAsResident={openResident}
            onBack={() => setScreen('landing')}
            onGoToSignup={() => setScreen('signup')}
          />
        )}
        {screen === 'signup' && (
          <UnifiedSignup
            onLoginAsVisitor={openVisitor}
            onLoginAsResident={openResident}
            onBack={() => setScreen('landing')}
            onGoToLogin={() => setScreen('login')}
          />
        )}
      </div>
    </main>
  );
}
