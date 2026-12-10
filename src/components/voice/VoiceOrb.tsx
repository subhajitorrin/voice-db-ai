'use client';

import React from 'react';
import { AlertCircle, Loader2, Mic, MicOff, PhoneOff, Volume2 } from 'lucide-react';
import { motion } from 'framer-motion';
import type { VoiceOrbState } from '@/types';
import { cn, formatTimerSeconds } from '@/lib/utils';
import { AudioWaveform } from '@/components/voice/AudioWaveform';

export function VoiceOrb({
  sessionActive,
  livekitConnected = false,
  state,
  durationSec,
  audioLevel,
  liveTranscript,
  aiCaption,
  processingPhase,
  vadSpeakingDetected,
  onToggleSession,
  onRetry,
  className,
}: {
  sessionActive: boolean;
  livekitConnected?: boolean;
  state: VoiceOrbState;
  durationSec: number;
  audioLevel: number;
  liveTranscript: string;
  aiCaption: string;
  processingPhase: string;
  vadSpeakingDetected: boolean;
  onToggleSession: () => void;
  onRetry: () => void;
  className?: string;
}) {
  const isListening = state === 'listening';
  const isProcessing = state === 'processing';
  const isSpeaking = state === 'speaking';
  const isError = state === 'error';

  const ringColor = !sessionActive
    ? 'border-[#242C3A]'
    : isSpeaking
    ? 'border-[#32C48D]'
    : isListening
    ? vadSpeakingDetected
      ? 'border-[#8B7CFF]'
      : 'border-[#8B7CFF]/60'
    : isProcessing
    ? 'border-[#8B7CFF]/70'
    : isError
    ? 'border-[#F06B75]'
    : 'border-[#242C3A]';

  const statusLabel = !sessionActive
    ? 'Tap mic to start talking'
    : isListening
    ? vadSpeakingDetected
      ? 'Hearing you...'
      : 'Listening · Speak naturally'
    : isProcessing
    ? processingPhase || 'Thinking...'
    : isSpeaking
    ? 'Speaking · Interrupt anytime'
    : isError
    ? 'Microphone unavailable'
    : 'Live session ready';

  return (
    <div className={cn('flex flex-col items-center justify-center py-3 text-center', className)}>
      {/* Live VAD Pill */}
      <div
        className={cn(
          'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
          sessionActive
            ? isSpeaking
              ? 'border-[#32C48D]/40 bg-[#32C48D]/10 text-[#32C48D]'
              : 'border-[#8B7CFF]/40 bg-[#8B7CFF]/10 text-[#C7C0FF]'
            : 'border-[#242C3A] bg-[#121722] text-[#929BAB]'
        )}
      >
        <span
          className={cn(
            'h-2 w-2 rounded-full',
            !sessionActive
              ? 'bg-[#6E788B]'
              : isSpeaking
              ? 'bg-[#32C48D] animate-pulse'
              : 'bg-[#8B7CFF] animate-pulse'
          )}
        />
        <span>
          {sessionActive
            ? `${livekitConnected ? 'LiveKit Agent' : 'Live Voice'} · ${formatTimerSeconds(durationSec)}`
            : 'Hands-free Voice Agent'}
        </span>
      </div>

      {/* Single Click Start / Click Again to Stop Orb */}
      <div className="relative my-5 flex items-center justify-center">
        {sessionActive && (isListening || isSpeaking) && (
          <>
            <motion.div
              className={cn(
                'absolute h-36 w-36 rounded-full border',
                isSpeaking ? 'border-[#32C48D]/35' : 'border-[#8B7CFF]/40'
              )}
              animate={{
                scale: [1, 1.15 + audioLevel * 0.14, 1],
                opacity: [0.65, 0.1, 0.65],
              }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.div
              className={cn(
                'absolute h-44 w-44 rounded-full border',
                isSpeaking ? 'border-[#32C48D]/15' : 'border-[#8B7CFF]/20'
              )}
              animate={{ scale: [1, 1.18, 1], opacity: [0.4, 0, 0.4] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut', delay: 0.25 }}
            />
          </>
        )}

        <motion.button
          type="button"
          onClick={isError ? onRetry : onToggleSession}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          aria-label={sessionActive ? 'Stop voice conversation' : 'Start voice conversation'}
          className={cn(
            'relative z-10 flex h-28 w-28 items-center justify-center rounded-full border-2 bg-[#121722] shadow-2xl transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#8B7CFF]/60',
            ringColor
          )}
        >
          <div
            className={cn(
              'flex h-20 w-20 items-center justify-center rounded-full transition-colors',
              !sessionActive
                ? 'bg-[#171D29] text-[#F5F7FA] hover:bg-[#8B7CFF]/20 hover:text-[#8B7CFF]'
                : isSpeaking
                ? 'bg-[#32C48D]/20 text-[#32C48D]'
                : isProcessing
                ? 'bg-[#8B7CFF]/20 text-[#8B7CFF]'
                : isError
                ? 'bg-[#F06B75]/20 text-[#F06B75]'
                : 'bg-[#8B7CFF] text-white'
            )}
          >
            {isError ? (
              <AlertCircle className="h-8 w-8" />
            ) : isProcessing ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : isSpeaking ? (
              <Volume2 className="h-8 w-8" />
            ) : sessionActive ? (
              <Mic className="h-8 w-8" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </div>
        </motion.button>
      </div>

      {/* Status + Real-Time Live Captions */}
      <p className="text-xs font-medium text-[#E2E6EF]">{statusLabel}</p>

      <div className="mt-3 w-full min-h-[76px] flex flex-col items-center justify-center space-y-2">
        {sessionActive && (isListening || isSpeaking) && (
          <AudioWaveform
            active
            level={isSpeaking ? 0.8 : vadSpeakingDetected ? Math.max(0.5, audioLevel) : 0.25}
            color={isSpeaking ? '#32C48D' : '#8B7CFF'}
            bars={12}
          />
        )}

        {sessionActive && isListening && liveTranscript && (
          <p className="rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-2 text-xs text-[#F5F7FA] leading-relaxed">
            &ldquo;{liveTranscript}&rdquo;
          </p>
        )}

        {sessionActive && isSpeaking && aiCaption && (
          <p className="rounded-lg border border-[#32C48D]/25 bg-[#32C48D]/5 px-3 py-2 text-xs text-[#D1F4E5] leading-relaxed">
            {aiCaption}
          </p>
        )}

        {sessionActive && (
          <button
            type="button"
            onClick={onToggleSession}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#F06B75]/35 bg-[#F06B75]/10 px-3 py-1.5 text-[11px] font-medium text-[#F06B75] hover:bg-[#F06B75]/20 transition-colors"
          >
            <PhoneOff className="h-3 w-3" />
            Click mic or here to stop
          </button>
        )}

        {!sessionActive && !isError && (
          <p className="text-[11px] text-[#6E788B] max-w-[250px] leading-relaxed">
            Speaks back in real time &amp; listens automatically until you tap the mic again.
          </p>
        )}

        {isError && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#242C3A] bg-[#121722] px-3 py-1.5 text-xs text-[#F5F7FA]"
          >
            <MicOff className="h-3.5 w-3.5 text-[#F06B75]" />
            Reset voice session
          </button>
        )}
      </div>
    </div>
  );
}
