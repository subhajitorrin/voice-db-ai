'use client';

import React from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { QueryResultSet } from '@/types';
import { QueryResultsTable } from '@/components/ui/QueryResultsTable';

export function ConfirmationDialog({
  open,
  title,
  description,
  sqlPreview,
  previewResults,
  confirmLabel = 'Confirm execution',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  sqlPreview?: string;
  previewResults?: QueryResultSet | null;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="fixed inset-0 bg-[#09290E]/30 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#262626] bg-[#111111] p-6 shadow-soft"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    destructive
                      ? 'border-[#D03839]/30 bg-[#E0ACA7]/25 text-[#D03839]'
                      : 'border-[#F4AE29]/45 bg-[#E6E8B2]/45 text-[#F4AE29]'
                  }`}
                >
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#FFFFFF]">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">{description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                className="rounded p-1 text-[#A1A1AA] hover:bg-[#171717] hover:text-[#FFFFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {sqlPreview && (
              <pre className="mt-4 overflow-x-auto rounded-lg border border-[#262626] bg-[#0A0A0A] p-3 font-mono text-xs text-[#FFFFFF]">
                {sqlPreview}
              </pre>
            )}

            {previewResults && previewResults.rows.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-medium text-[#D03839]">
                  Records to be deleted ({previewResults.rowCount} found):
                </p>
                <QueryResultsTable
                  result={previewResults}
                  compact
                  pageSize={5}
                  showExports={false}
                />
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg border border-[#262626] bg-[#111111] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#171717] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium text-white transition-colors ${
                  destructive
                    ? 'bg-[#D03839] hover:bg-[#B82D2E]'
                    : 'bg-[#1A5F3D] hover:bg-[#23784F] active:bg-[#FFFFFF]'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
