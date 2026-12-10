'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { VoiceProvider } from '@/context/voice-context';
import { MiniVoiceWidget } from '@/components/voice/MiniVoiceWidget';

export default function AppShellLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <VoiceProvider>
      <div className="flex min-h-screen bg-[#000000] text-[#FFFFFF]">
        <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

        <div className="flex min-w-0 flex-1 flex-col">
          <Header onOpenMobileNav={() => setMobileOpen(true)} />
          <main className="flex-1">{children}</main>
        </div>

        <MiniVoiceWidget />
      </div>
    </VoiceProvider>
  );
}
