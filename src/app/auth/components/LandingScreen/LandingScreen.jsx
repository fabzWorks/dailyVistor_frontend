'use client';

import { ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import './LandingScreen.css';

// Parent props come from LoginPage (src/app/page.jsx).
export const LandingScreen = ({ onLogin, onSignup }) => {
  return (
    <div className="landing-screen">
      {/* Child props go to motion.div (motion/react). */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        className="landing-screen-brand"
      >
        <div className="landing-screen-logo">
          <ShieldCheck />
        </div>
        <h1 className="landing-screen-title">SmartEntry</h1>
        <p className="landing-screen-description">Smart Visitor & Service Management</p>
      </motion.div>
      {/* Child props go to motion.div (motion/react). */}
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="landing-screen-actions"
      >
        <button
          onClick={onLogin}
          className="landing-screen-login"
        >
          Log In
        </button>
        <button
          onClick={onSignup}
          className="landing-screen-signup"
        >
          Create Account
        </button>
      </motion.div>
    </div>
  );
};
