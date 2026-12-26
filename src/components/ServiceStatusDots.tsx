"use client";

import { useEffect, useState } from "react";

type ServiceHealth = {
  nextjs: boolean | null;
  livekit: boolean | null;
  pythonAgent: boolean | null;
  sileroVad: boolean | null;
  deepgram: boolean | null;
  openrouter: boolean | null;
};

const SERVICES: { key: keyof ServiceHealth; label: string }[] = [
  { key: "nextjs", label: "Next.js" },
  { key: "livekit", label: "LiveKit" },
  { key: "pythonAgent", label: "Python Agent" },
  { key: "sileroVad", label: "Silero VAD" },
  { key: "deepgram", label: "Deepgram" },
  { key: "openrouter", label: "OpenRouter" },
];

export function ServiceStatusDots() {
  const [health, setHealth] = useState<ServiceHealth>({
    nextjs: null,
    livekit: null,
    pythonAgent: null,
    sileroVad: null,
    deepgram: null,
    openrouter: null,
  });

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const res = await fetch("/api/health/services");
        if (!res.ok) throw new Error("Failed");
        const data = await res.json();
        if (active) {
          setHealth({
            nextjs: Boolean(data.nextjs),
            livekit: Boolean(data.livekit),
            pythonAgent: Boolean(data.pythonAgent),
            sileroVad: Boolean(data.sileroVad),
            deepgram: Boolean(data.deepgram),
            openrouter: Boolean(data.openrouter),
          });
        }
      } catch {
        if (active) {
          setHealth({
            nextjs: false,
            livekit: false,
            pythonAgent: false,
            sileroVad: false,
            deepgram: false,
            openrouter: false,
          });
        }
      }
    };
    check();
    const id = setInterval(check, 30000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const dotClass = (ok: boolean | null) =>
    ok === null
      ? "bg-zinc-500 animate-pulse"
      : ok
        ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
        : "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.7)]";

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-[#262626] bg-[#111111] px-3 py-2 text-xs text-zinc-300">
      {SERVICES.map(({ key, label }) => {
        const status = health[key];
        return (
          <div key={key} className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${dotClass(status)}`} />
              {label}
            </span>
            <span className="text-[11px] text-zinc-500">
              {status === null ? "Checking..." : status ? "Active" : "Offline"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
