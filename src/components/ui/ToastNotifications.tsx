'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '@/context/app-context';
import { cn } from '@/lib/utils';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const iconMap = {
            success: <CheckCircle2 className="h-4 w-4 text-[#32C48D] shrink-0 mt-0.5" />,
            error: <AlertCircle className="h-4 w-4 text-[#F06B75] shrink-0 mt-0.5" />,
            warning: <TriangleAlert className="h-4 w-4 text-[#F5B84B] shrink-0 mt-0.5" />,
            info: <Info className="h-4 w-4 text-[#8B7CFF] shrink-0 mt-0.5" />,
          };

          const borderMap = {
            success: 'border-[#32C48D]/30',
            error: 'border-[#F06B75]/35',
            warning: 'border-[#F5B84B]/30',
            info: 'border-[#8B7CFF]/30',
          };

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-lg border bg-[#121722] p-3.5 shadow-xl',
                borderMap[toast.variant]
              )}
            >
              {iconMap[toast.variant]}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#F5F7FA]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#929BAB] leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                className="rounded p-1 text-[#929BAB] hover:bg-[#171D29] hover:text-[#F5F7FA] transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
