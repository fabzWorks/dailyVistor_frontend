import './globals.css';
import { Toaster, ProjectClockSync } from '@/global/components';
import './layout.css';

export const metadata = {
  title: 'Smart Visitor Management App',
  description: 'Streamline visitor and service management for residents and service providers with scheduling, tracking and notifications.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="layout-body">
        <ProjectClockSync />
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
