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
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#242C3A] bg-[#121722] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    destructive
                      ? 'border-[#F06B75]/30 bg-[#F06B75]/10 text-[#F06B75]'
                      : 'border-[#F5B84B]/30 bg-[#F5B84B]/10 text-[#F5B84B]'
                  }`}
                >
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F7FA]">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#929BAB]">{description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCancel}
                className="rounded p-1 text-[#929BAB] hover:bg-[#171D29] hover:text-[#F5F7FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {sqlPreview && (
              <pre className="mt-4 overflow-x-auto rounded-lg border border-[#242C3A] bg-[#090B10] p-3 font-mono text-xs text-[#F5F7FA]">
                {sqlPreview}
              </pre>
            )}

            {previewResults && previewResults.rows.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-medium text-[#F06B75]">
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
                className="rounded-lg border border-[#242C3A] bg-[#171D29] px-3.5 py-2 text-xs font-medium text-[#F5F7FA] hover:bg-[#1E2636] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium text-white transition-colors ${
                  destructive
                    ? 'bg-[#F06B75] hover:bg-[#e15560]'
                    : 'bg-[#8B7CFF] hover:bg-[#7968F5]'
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
