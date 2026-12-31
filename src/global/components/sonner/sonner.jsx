'use client';

import { Toaster as Sonner } from 'sonner';
import './sonner.css';

// Parent props come from RootLayout (src/app/layout.jsx).
const Toaster = ({ ...props }) => {

  return (
    // Child props go to Toaster (sonner).
    <Sonner
      theme="system"
      className="app-toaster"
      {...props}
    />
  );
};

export { Toaster };
