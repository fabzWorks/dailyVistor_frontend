'use client';

import { Toaster as Sonner } from 'sonner';
import './sonner.css';

const Toaster = ({ ...props }) => {

  return (
    <Sonner
      theme="system"
      className="app-toaster"
      {...props}
    />
  );
};

export { Toaster };
