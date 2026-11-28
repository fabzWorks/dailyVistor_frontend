import type { Metadata } from 'next';
import '../styles/index.css';
import { AppStateProvider } from '../components/providers/AppState';
import { Toaster } from '../components/ui/sonner';

export const metadata: Metadata = {
  title: 'Smart Visitor Management App',
  description:
    'Streamline visitor and service management for residents and service providers with scheduling, tracking and notifications.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <AppStateProvider>
          {children}
          <Toaster position="top-center" richColors />
        </AppStateProvider>
      </body>
    </html>
  );
}
