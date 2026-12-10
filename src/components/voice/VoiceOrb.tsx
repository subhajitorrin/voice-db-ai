'use client';

import React from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { VoiceOrbState } from '@/types';
import { cn, formatTimerSeconds } from '@/lib/utils';
import { AudioWaveform } from '@/components/voice/AudioWaveform';

export function VoiceOrb({
  state,
  durationSec,
  liveTranscript,
  processingPhase,
  isPaused,
  onStartListening,
  onStopListening,
  onTogglePauseSpeaking,
  onStopSpeaking,
  onInterrupt,
  onRetry,
  className,
}: {
  state: VoiceOrbState;
  durationSec: number;
  liveTranscript: string;
  processingPhase: string;
  isPaused: boolean;
  onStartListening: () => void;
  onStopListening: () => void;
  onTogglePauseSpeaking: () => void;
  onStopSpeaking: () => void;
  onInterrupt: () => void;
  onRetry: () => void;
  className?: string;
}) {
  const isListening = state === 'listening';
  const isProcessing = state === 'processing';
  const isSpeaking = state === 'speaking';
  const isInterrupted = state === 'interrupted';
  const isError = state === 'error';

  const ringColor = isListening
    ? 'border-[#8B7CFF]'
    : isSpeaking
    ? 'border-[#32C48D]'
    : isProcessing
    ? 'border-[#8B7CFF]/60'
    : isInterrupted
    ? 'border-[#F5B84B]'
    : isError
    ? 'border-[#F06B75]'
    : 'border-[#242C3A]';

  const statusText = {
    idle: 'Tap microphone to ask',
    listening: `Listening · ${formatTimerSeconds(durationSec)}`,
    processing: processingPhase || 'Thinking...',
    speaking: isPaused ? 'Paused' : 'Speaking answer...',
    interrupted: 'Paused · Tap to speak',
    error: 'Microphone unavailable',
  }[state];

  const handlePrimaryOrbClick = () => {
    if (isListening) onStopListening();
    else if (isSpeaking) onInterrupt();
    else if (isError) onRetry();
    else if (!isProcessing) onStartListening();
  };

  return (
    <div className={cn('flex flex-col items-center justify-center py-4 text-center', className)}>
      {/* Circular Microphone Orb */}
      <div className="relative my-4 flex items-center justify-center">
        {(isListening || (isSpeaking && !isPaused)) && (
          <motion.div
            className={cn(
              'absolute h-36 w-36 rounded-full border',
              isSpeaking ? 'border-[#32C48D]/35' : 'border-[#8B7CFF]/40'
            )}
            animate={{ scale: [1, 1.22, 1], opacity: [0.65, 0, 0.65] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}

        <motion.button
          type="button"
          onClick={handlePrimaryOrbClick}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          aria-label={isListening ? 'Stop listening' : 'Start voice query'}
          className={cn(
            'relative z-10 flex h-28 w-28 items-center justify-center rounded-full border-2 bg-[#121722] shadow-2xl transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#8B7CFF]/60',
            ringColor
          )}
        >
          <div
            className={cn(
              'flex h-20 w-20 items-center justify-center rounded-full transition-colors',
              isListening
                ? 'bg-[#8B7CFF] text-white'
                : isSpeaking
                ? 'bg-[#32C48D]/20 text-[#32C48D]'
                : isProcessing
                ? 'bg-[#8B7CFF]/20 text-[#8B7CFF]'
                : isInterrupted
                ? 'bg-[#F5B84B]/15 text-[#F5B84B]'
                : isError
                ? 'bg-[#F06B75]/15 text-[#F06B75]'
                : 'bg-[#171D29] text-[#F5F7FA] hover:bg-[#8B7CFF]/15 hover:text-[#8B7CFF]'
            )}
          >
            {isListening ? (
              <Mic className="h-8 w-8" />
            ) : isProcessing ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : isSpeaking ? (
              <Volume2 className="h-8 w-8" />
            ) : isInterrupted ? (
              <MicOff className="h-7 w-7" />
            ) : isError ? (
              <AlertCircle className="h-8 w-8" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </div>
        </motion.button>
      </div>

      {/* Simple Human Status Label */}
      <p className="mt-2 text-xs font-medium text-[#D1D7E2]">{statusText}</p>

      {/* Active Waveform / Controls */}
      <div className="mt-3 w-full min-h-[56px] flex flex-col items-center justify-center">
        {isListening && (
          <div className="w-full space-y-2.5">
            <AudioWaveform active color="#8B7CFF" bars={12} />
            {liveTranscript && (
              <p className="text-xs text-[#F5F7FA] leading-relaxed">&ldquo;{liveTranscript}&rdquo;</p>
            )}
            <button
              type="button"
              onClick={onStopListening}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#7968F5]"
            >
              <Square className="h-3 w-3 fill-current" />
              Done
            </button>
          </div>
        )}

        {isSpeaking && (
          <div className="w-full space-y-2.5">
            <AudioWaveform active paused={isPaused} color="#32C48D" bars={12} />
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onTogglePauseSpeaking}
                className="inline-flex items-center gap-1 rounded-lg border border-[#242C3A] bg-[#121722] px-2.5 py-1 text-xs text-[#F5F7FA]"
              >
                {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                {isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex items-center gap-1 rounded-lg border border-[#242C3A] bg-[#121722] px-2.5 py-1 text-xs text-[#929BAB] hover:text-[#F5F7FA]"
              >
                Stop
              </button>
              <button
                type="button"
                onClick={onInterrupt}
                className="inline-flex items-center gap-1 rounded-lg border border-[#F5B84B]/30 bg-[#F5B84B]/10 px-2.5 py-1 text-xs text-[#F5B84B]"
              >
                Interrupt
              </button>
            </div>
          </div>
        )}

        {isError && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs text-[#F5F7FA]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
