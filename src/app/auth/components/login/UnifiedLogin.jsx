'use client';

import { useState } from 'react';
import { ChevronLeft, Lock, Mail, ShieldCheck } from 'lucide-react';
import axios from '../../../../lib/axios';
import './UnifiedLogin.css';

// Parent props come from LoginPage (src/app/page.jsx).
export function UnifiedLogin({ onSignedIn, onBack, onGoToSignup }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  async function logIn(event) {
    event.preventDefault();
    setMessage('');

    const address = email.trim();
    if (!address || !password) {
      setMessage('Enter email and password.');
      return;
    }

    try {
      const user = await axios.post('/auth/login', { email: address, password });
      onSignedIn(user);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Login failed.');
    }
  }

  return (
    <div className="unified-login">
      <header>
        <div aria-hidden="true"><ShieldCheck /></div>
        <h2>Welcome Back</h2>
        <p>Sign in to your account</p>
      </header>

      <section>
        <form onSubmit={logIn}>
          <div>
            <label htmlFor="login-email">Email Address</label>
            <div>
              {/* Child props go to Mail (lucide-react). */}
              <Mail aria-hidden="true" />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                placeholder="your@email.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password">Password</label>
            <div>
              {/* Child props go to Lock (lucide-react). */}
              <Lock aria-hidden="true" />
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <label className="show-password">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(event) => setShowPassword(event.target.checked)}
              />
              Show password
            </label>
          </div>

          {message && <p role="alert">{message}</p>}

          <button type="submit">Log In</button>
        </form>

        <footer>
          <div aria-hidden="true">or</div>
          <p>
            No account?{' '}
            <button type="button" onClick={onGoToSignup}>Sign Up</button>
          </p>
          <button type="button" onClick={onBack}><ChevronLeft /* Child props go to ChevronLeft (lucide-react). */ aria-hidden="true" /> Back</button>
        </footer>
      </section>
    </div>
  );
}
