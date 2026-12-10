'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Maximize2, MicOff } from 'lucide-react';
import { useVoice } from '@/context/voice-context';
import { FiveDotsVisualizer } from '@/components/voice/FiveDotsVisualizer';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';

export function MiniVoiceWidget() {
  const pathname = usePathname();
  const {
    sessionActive,
    orbState,
    agentBands,
    toggleVoiceSession,
    pendingApproval,
    handleApproveDelete,
    handleCancelDelete,
  } = useVoice();

  const isVoicePage = pathname === '/app';

  return (
    <>
      {!isVoicePage && sessionActive && (
        <div className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full border border-[#262626] bg-[#111111] px-4 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.65)]">
          <span className="text-xs font-medium text-[#FFFFFF]">Julia</span>
          <FiveDotsVisualizer
            bands={agentBands}
            active={sessionActive}
            speaking={orbState === 'speaking'}
            size="sm"
          />

          <div className="h-4 w-px bg-[#262626]" />

          <button
            type="button"
            onClick={toggleVoiceSession}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#171717] px-3 py-1 text-[11px] font-medium text-[#FFFFFF] hover:bg-[#262626] transition-colors"
            aria-label="Turn voice off"
          >
            <MicOff className="h-3 w-3 text-[#D03839]" />
            <span>Off</span>
          </button>

          <Link
            href="/app"
            className="inline-flex items-center justify-center rounded-full p-1.5 text-[#A1A1AA] hover:bg-[#171717] hover:text-[#FFFFFF] transition-colors"
            title="Open Voice Assistant"
            aria-label="Open Voice Assistant"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {!isVoicePage && (
        <ConfirmationDialog
          open={Boolean(pendingApproval)}
          title="Approve Database Deletion"
          description="Review the statement and affected records below before deleting from your PostgreSQL database."
          sqlPreview={pendingApproval?.sql}
          previewResults={pendingApproval?.previewResults}
          confirmLabel="Approve & Delete"
          destructive
          onConfirm={handleApproveDelete}
          onCancel={handleCancelDelete}
        />
      )}
    </>
  );
}
