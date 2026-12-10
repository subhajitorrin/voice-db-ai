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

  const statusPill = {
    idle: { label: 'Ready · Click to speak', color: 'text-[#929BAB] border-[#242C3A] bg-[#171D29]' },
    listening: {
      label: `Microphone active · ${formatTimerSeconds(durationSec)}`,
      color: 'text-[#8B7CFF] border-[#8B7CFF]/40 bg-[#8B7CFF]/10',
    },
    processing: {
      label: processingPhase || 'Understanding your request...',
      color: 'text-[#8B7CFF] border-[#8B7CFF]/40 bg-[#8B7CFF]/10',
    },
    speaking: {
      label: isPaused ? 'Voice paused' : 'Speaking response',
      color: 'text-[#32C48D] border-[#32C48D]/40 bg-[#32C48D]/10',
    },
    interrupted: {
      label: 'Interrupted · Ready when you are',
      color: 'text-[#F5B84B] border-[#F5B84B]/40 bg-[#F5B84B]/10',
    },
    error: {
      label: 'Microphone unavailable',
      color: 'text-[#F06B75] border-[#F06B75]/40 bg-[#F06B75]/10',
    },
  }[state];

  const handlePrimaryOrbClick = () => {
    if (isListening) onStopListening();
    else if (isSpeaking) onInterrupt();
    else if (isError) onRetry();
    else if (!isProcessing) onStartListening();
  };

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-[#242C3A] bg-[#121722]/90 px-5 py-6 text-center',
        className
      )}
    >
      {/* Status indicator */}
      <div
        className={cn(
          'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
          statusPill.color
        )}
      >
        {isListening && <span className="h-2 w-2 rounded-full bg-[#F06B75] animate-pulse" />}
        {isProcessing && <Loader2 className="h-3 w-3 animate-spin" />}
        {isSpeaking && !isPaused && <Volume2 className="h-3 w-3" />}
        <span>{statusPill.label}</span>
      </div>

      {/* Circular Microphone Orb */}
      <div className="relative my-6 flex items-center justify-center">
        {/* Outer reactive pulse rings */}
        {(isListening || (isSpeaking && !isPaused)) && (
          <>
            <motion.div
              className={cn(
                'absolute h-36 w-36 rounded-full border',
                isSpeaking ? 'border-[#32C48D]/30' : 'border-[#8B7CFF]/35'
              )}
              animate={{ scale: [1, 1.24, 1], opacity: [0.6, 0, 0.6] }}
              transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className={cn(
                'absolute h-44 w-44 rounded-full border',
                isSpeaking ? 'border-[#32C48D]/15' : 'border-[#8B7CFF]/20'
              )}
              animate={{ scale: [1, 1.18, 1], opacity: [0.4, 0, 0.4] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
            />
          </>
        )}

        <motion.button
          type="button"
          onClick={handlePrimaryOrbClick}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          aria-label={isListening ? 'Stop listening' : 'Start voice query'}
          className={cn(
            'relative z-10 flex h-28 w-28 items-center justify-center rounded-full border-2 bg-[#171D29] shadow-2xl transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#8B7CFF]/60',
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
                : 'bg-[#121722] text-[#F5F7FA] hover:bg-[#8B7CFF]/15 hover:text-[#8B7CFF]'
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

      {/* Waveform & State Details */}
      <div className="w-full max-w-md min-h-[54px] flex flex-col items-center justify-center">
        {isListening && (
          <div className="w-full space-y-2">
            <AudioWaveform active color="#8B7CFF" />
            <p className="text-xs text-[#F5F7FA] font-medium min-h-[18px]">
              {liveTranscript || 'Listening to your question...'}
            </p>
            <button
              type="button"
              onClick={onStopListening}
              className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#7968F5]"
            >
              <Square className="h-3 w-3 fill-current" />
              Done speaking
            </button>
          </div>
        )}

        {isProcessing && (
          <div className="w-full max-w-xs space-y-2.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#171D29]">
              <motion.div
                className="h-full bg-[#8B7CFF]"
                initial={{ width: '15%' }}
                animate={{ width: ['20%', '65%', '92%'] }}
                transition={{ duration: 1.6, repeat: Infinity }}
              />
            </div>
            <div className="flex justify-center gap-2 text-[11px] text-[#929BAB]">
              <span className="text-[#F5F7FA]">{processingPhase}</span>
            </div>
          </div>
        )}

        {isSpeaking && (
          <div className="w-full space-y-3">
            <AudioWaveform active paused={isPaused} color="#32C48D" />
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onTogglePauseSpeaking}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#171D29] px-3 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#344054]"
              >
                {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                {isPaused ? 'Resume voice' : 'Pause voice'}
              </button>
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#171D29] px-3 py-1.5 text-xs font-medium text-[#929BAB] hover:text-[#F5F7FA]"
              >
                <Square className="h-3 w-3" />
                Stop speaking
              </button>
              <button
                type="button"
                onClick={onInterrupt}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5B84B]/30 bg-[#F5B84B]/10 px-3 py-1.5 text-xs font-medium text-[#F5B84B] hover:bg-[#F5B84B]/20"
              >
                <Mic className="h-3 w-3" />
                Interrupt
              </button>
            </div>
          </div>
        )}

        {isInterrupted && (
          <div className="space-y-2">
            <p className="text-xs text-[#929BAB]">
              Response interrupted. Tap the orb to ask a follow-up question.
            </p>
            <button
              type="button"
              onClick={onStartListening}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8B7CFF] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#7968F5]"
            >
              <Mic className="h-3.5 w-3.5" />
              Speak again
            </button>
          </div>
        )}

        {isError && (
          <div className="space-y-2">
            <p className="text-xs text-[#F06B75]">
              Microphone input unavailable or permission denied. You can retry or use Mock Voice
              simulation.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#171D29] px-3.5 py-1.5 text-xs font-medium text-[#F5F7FA] hover:border-[#8B7CFF]/50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry microphone
            </button>
          </div>
        )}

        {state === 'idle' && (
          <p className="text-xs text-[#929BAB]">
            Tap the orb and ask about revenue, orders, inventory, or schema structure.
          </p>
        )}
      </div>
    </div>
  );
}
