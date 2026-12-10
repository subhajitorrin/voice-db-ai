'use client';

import React, { useState } from 'react';
import { Check, Mic, Volume2 } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { cn } from '@/lib/utils';

const VOICES = [
  { id: 'aria', name: 'Aria', tone: 'Warm, analytical, crisp diction' },
  { id: 'orion', name: 'Orion', tone: 'Calm baritone, executive briefing' },
  { id: 'nova', name: 'Nova', tone: 'Energetic, fast-paced developer' },
  { id: 'atlas', name: 'Atlas', tone: 'Neutral studio precision' },
] as const;

export default function VoiceSettingsPage() {
  const { voiceSettings, updateVoiceSettings, pushToast } = useApp();
  const [previewing, setPreviewing] = useState(false);

  const handlePreviewVoice = () => {
    setPreviewing(true);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(
        `Hello Alex. VoiceDB AI is connected to Acme Commerce using the ${voiceSettings.voiceId} voice profile.`
      );
      u.rate = voiceSettings.speed;
      u.lang = voiceSettings.language;
      u.onend = () => setPreviewing(false);
      u.onerror = () => setPreviewing(false);
      window.speechSynthesis.speak(u);
    } else {
      setTimeout(() => setPreviewing(false), 1800);
    }
    pushToast({
      title: `Previewing ${voiceSettings.voiceId} voice`,
      description: `Speed ${voiceSettings.speed.toFixed(1)}x`,
      variant: 'info',
    });
  };

  return (
    <div className="space-y-6">
      {/* AI Voice Selection */}
      <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F5F7FA]">AI Voice Profile</h2>
            <p className="text-xs text-[#929BAB]">
              Choose the neural voice persona used in the AI Assistant.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePreviewVoice}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#8B7CFF]/40 bg-[#8B7CFF]/12 px-3.5 py-1.5 text-xs font-medium text-[#C7C0FF] hover:bg-[#8B7CFF]/20"
          >
            <Volume2 className={cn('h-3.5 w-3.5', previewing && 'animate-pulse')} />
            {previewing ? 'Playing preview...' : 'Voice preview'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {VOICES.map((v) => {
            const selected = voiceSettings.voiceId === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => updateVoiceSettings({ voiceId: v.id })}
                className={cn(
                  'flex items-start justify-between rounded-xl border p-4 text-left transition-colors',
                  selected
                    ? 'border-[#8B7CFF] bg-[#8B7CFF]/10'
                    : 'border-[#242C3A] bg-[#0D1017] hover:border-[#344054]'
                )}
              >
                <div>
                  <p className="text-xs font-semibold text-[#F5F7FA]">{v.name}</p>
                  <p className="mt-1 text-[11px] text-[#929BAB]">{v.tone}</p>
                </div>
                {selected && <Check className="h-4 w-4 text-[#8B7CFF]" />}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-5 pt-2 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-[#D1D7E2]">Voice speed</span>
              <span className="font-mono text-[#8B7CFF]">{voiceSettings.speed.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0.7"
              max="1.5"
              step="0.1"
              value={voiceSettings.speed}
              onChange={(e) => updateVoiceSettings({ speed: Number(e.target.value) })}
              className="w-full accent-[#8B7CFF]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D7E2]">Recognition language</label>
            <select
              value={voiceSettings.language}
              onChange={(e) => updateVoiceSettings({ language: e.target.value })}
              className="w-full rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA]"
            >
              <option value="en-IN">English (India)</option>
              <option value="en-US">English (US)</option>
              <option value="en-GB">English (UK)</option>
              <option value="hi-IN">Hindi / Hinglish (Beta)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Microphone & Interaction Toggles */}
      <div className="rounded-xl border border-[#242C3A] bg-[#121722] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Mic className="h-4 w-4 text-[#8B7CFF]" />
          <h2 className="text-sm font-semibold text-[#F5F7FA]">Microphone &amp; Conversation Controls</h2>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#D1D7E2]">Input device</label>
          <select
            value={voiceSettings.microphoneId}
            onChange={(e) => updateVoiceSettings({ microphoneId: e.target.value })}
            className="w-full max-w-md rounded-lg border border-[#242C3A] bg-[#0D1017] px-3 py-2 text-xs text-[#F5F7FA]"
          >
            <option value="default">System Default Microphone</option>
            <option value="studio-usb">Studio Condenser USB Mic</option>
            <option value="airpods">Wireless Headset Input</option>
          </select>
        </div>

        <div className="divide-y divide-[#242C3A]">
          {[
            {
              key: 'autoListen' as const,
              title: 'Auto-listening after AI finishes speaking',
              desc: 'Automatically reopen the microphone for hands-free follow-up queries.',
            },
            {
              key: 'allowInterruptions' as const,
              title: 'Allow voice interruptions (barge-in)',
              desc: 'Stop AI audio output immediately when you tap or speak.',
            },
            {
              key: 'mockMode' as const,
              title: 'Mock LiveKit Voice Mode',
              desc: 'Simulates voice transcription locally when LiveKit credentials are not configured.',
            },
          ].map((toggle) => (
            <div key={toggle.key} className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-xs font-medium text-[#F5F7FA]">{toggle.title}</p>
                <p className="mt-0.5 text-[11px] text-[#929BAB]">{toggle.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={voiceSettings[toggle.key]}
                onClick={() => updateVoiceSettings({ [toggle.key]: !voiceSettings[toggle.key] })}
                className={cn(
                  'relative h-5 w-9 shrink-0 rounded-full transition-colors',
                  voiceSettings[toggle.key] ? 'bg-[#8B7CFF]' : 'bg-[#242C3A]'
                )}
              >
                <span
                  className={cn(
                    'block h-3.5 w-3.5 rounded-full bg-white transition-transform',
                    voiceSettings[toggle.key] ? 'translate-x-4.5' : 'translate-x-1'
                  )}
                />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
