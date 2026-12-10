import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/context/app-context';
import { ToastContainer } from '@/components/ui/ToastNotifications';

export const metadata: Metadata = {
  title: 'VoiceDB AI — Talk to your PostgreSQL database',
  description:
    'Connect PostgreSQL and explore, analyze, and manage your data through natural voice and AI conversations.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#090B10] text-[#F5F7FA] selection:bg-[#8B7CFF]/30 selection:text-[#F5F7FA]">
        <AppProvider>
          {children}
          <ToastContainer />
        </AppProvider>
      </body>
    </html>
  );
}
