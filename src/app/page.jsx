'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LandingScreen, UnifiedLogin, UnifiedSignup } from '@/app/auth/components';
import { ProjectClockControl } from '@/global/components';
import { readSession, saveSession } from '@/lib/session';
import './page.css';

export default function LoginPage() {
  const router = useRouter();

  const [screen, setScreen] = useState('landing');

  useEffect(() => {
    const session = readSession();
    if (session) router.replace(`/${session.role}`);
  }, [router]);

  function openDashboard(user, shifts = []) {
    const role = user.role === 'PROVIDER' ? 'visitor' : 'resident';
    const { userId, name, email, alertRadiusMeters } = user;
    const sessionUser = { userId, name, email, role: user.role, alertRadiusMeters };
    saveSession({ role, sessionUser, visitorShifts: shifts });
    router.push(`/${role}`);
  }

  const showLanding = () => setScreen('landing');
  const showLogin = () => setScreen('login');
  const showSignup = () => setScreen('signup');

  return (
    <main className="login-page-main">
      <div className="login-page-card">
        {screen === 'landing' && (
          <>
            {/* Child props go to LandingScreen (src/app/auth/components/LandingScreen/LandingScreen.jsx). */}
            <LandingScreen
              onLogin={showLogin}
              onSignup={showSignup}
            />

            <div className="login-page-clock">
              <ProjectClockControl />
            </div>
          </>
        )}
        
       

        {screen === 'login' && (
          // Child props go to UnifiedLogin (src/app/auth/components/login/UnifiedLogin.jsx).
          <UnifiedLogin
            onSignedIn={openDashboard}
            onBack={showLanding}
            onGoToSignup={showSignup}
          />
        )}

        {screen === 'signup' && (
          // Child props go to UnifiedSignup (src/app/auth/components/signup/UnifiedSignup.jsx).
          <UnifiedSignup
            onSignedIn={openDashboard}
            onBack={showLanding}
            onGoToLogin={showLogin}
          />
        )}
      </div>
    </main>
  );
}
