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
            success: <CheckCircle2 className="h-4 w-4 text-[#FFFFFF] shrink-0 mt-0.5" />,
            error: <AlertCircle className="h-4 w-4 text-[#D03839] shrink-0 mt-0.5" />,
            warning: <TriangleAlert className="h-4 w-4 text-[#F4AE29] shrink-0 mt-0.5" />,
            info: <Info className="h-4 w-4 text-[#FFFFFF] shrink-0 mt-0.5" />,
          };

          const borderMap = {
            success: 'border-[#67B98B]/55',
            error: 'border-[#D03839]/40',
            warning: 'border-[#F4AE29]/55',
            info: 'border-[#ADB6F1]/70',
          };

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-lg border bg-[#111111] p-3.5 shadow-soft',
                borderMap[toast.variant]
              )}
            >
              {iconMap[toast.variant]}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#FFFFFF]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#A1A1AA] leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                onClick={() => dismissToast(toast.id)}
                className="rounded p-1 text-[#A1A1AA] hover:bg-[#171717] hover:text-[#FFFFFF] transition-colors"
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
