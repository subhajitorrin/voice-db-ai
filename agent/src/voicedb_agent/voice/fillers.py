from __future__ import annotations

import asyncio
import logging
import random
import re
import time
from collections.abc import AsyncIterator
from typing import Any

from livekit import rtc
from livekit.agents import tts

logger = logging.getLogger("voicedb.fillers")

ACK_PHRASES: tuple[str, ...] = (
    "Hmm...",
    "Wait...",
    "Hmm, umm...",
    "Umm...",
    "Hold on...",
    "One sec...",
    "Hmm, wait...",
    "Ahh, wait...",
    "Yeah, hold on...",
    "Got it...",
    "Okay...",
    "Sure...",
    "Uh-huh...",
    "Right...",
    "Alright...",
    "Let's see...",
    "Hmm, let's see...",
    "Just a sec...",
    "Wait a sec...",
    "Oh, okay...",
    "Mmm...",
    "Yup, one sec...",
    "Give me a sec...",
    "Hang on...",
)

WAIT_PHRASES: tuple[str, ...] = (
    "Almost there...",
    "Just a sec, getting the data...",
    "Pulling that up for you...",
    "Hmm, almost done...",
    "One more second...",
    "Still on it, hang on...",
    "Almost got it...",
    "Just a moment...",
)

MILESTONE_PHRASES: dict[str, tuple[str, ...]] = {
    "CREATE": (
        "I created that table, moving on to the next step.",
        "Got that table set up, checking what's next.",
    ),
    "INSERT": (
        "I added those records, wrapping up now.",
        "Got those entries saved, just finishing up.",
    ),
    "UPDATE": (
        "I updated that for you, finishing up now.",
        "Got those changes applied, almost done.",
    ),
    "ALTER": (
        "I updated the table structure, moving on.",
    ),
    "SELECT": (
        "Found the data, putting the answer together.",
        "Got the results, summarizing them for you.",
    ),
}

_SQL_VERB_RE = re.compile(r"^\s*([A-Za-z]+)")


def pick_ack_phrase() -> str:
    return random.choice(ACK_PHRASES)


def pick_wait_phrase() -> str:
    return random.choice(WAIT_PHRASES)


def describe_sql_milestone(event_type: str, payload: dict[str, Any]) -> str | None:
    """Return a short, human-like progress line for a LangGraph SQL sub-step."""
    if event_type == "query_results":
        sql = str(payload.get("sql", ""))
        match = _SQL_VERB_RE.match(sql)
        verb = match.group(1).upper() if match else ""
        options = MILESTONE_PHRASES.get(verb)
        if options:
            return random.choice(options)
        return "Finished that step, wrapping up now."

    if event_type == "sql_generated":
        return "I'm processing that now."

    return None


class SpeechCooldown:
    """Prevents parallel tool calls from speaking overlapping filler phrases."""

    def __init__(self, min_interval_sec: float = 3.2) -> None:
        self._min_interval_sec = min_interval_sec
        self._last_spoken_at: float = 0.0

    def try_acquire(self, *, min_interval_sec: float | None = None) -> bool:
        now = time.monotonic()
        interval = (
            self._min_interval_sec if min_interval_sec is None else min_interval_sec
        )
        if now - self._last_spoken_at < interval:
            return False
        self._last_spoken_at = now
        return True

    def mark_spoken(self) -> None:
        self._last_spoken_at = time.monotonic()


class FillerAudioCache:
    """Pre-synthesizes common filler phrases once so playback uses ~0% CPU."""

    def __init__(self) -> None:
        self._frames: dict[str, list[rtc.AudioFrame]] = {}
        self._warmed = False
        self._warm_task: asyncio.Task[None] | None = None

    def start_warming(self, tts_engine: tts.TTS) -> None:
        if self._warmed or (self._warm_task and not self._warm_task.done()):
            return
        self._warm_task = asyncio.create_task(
            self.warm_up(tts_engine), name="filler_audio_warmup"
        )

    async def warm_up(self, tts_engine: tts.TTS) -> None:
        if self._warmed:
            return
        phrases = (*ACK_PHRASES, *WAIT_PHRASES)
        for phrase in phrases:
            if phrase in self._frames:
                continue
            try:
                frames: list[rtc.AudioFrame] = []
                async with tts_engine.synthesize(phrase) as stream:
                    async for ev in stream:
                        frames.append(ev.frame)
                if frames:
                    self._frames[phrase] = frames
            except Exception as exc:
                logger.debug("Failed to pre-warm filler %r: %s", phrase, exc)
            # Yield briefly between phrases so startup stays gentle on low-end CPUs.
            await asyncio.sleep(0.02)
        self._warmed = True
        logger.debug("Pre-warmed %d filler audio phrases", len(self._frames))

    def get_audio_iter(self, phrase: str) -> AsyncIterator[rtc.AudioFrame] | None:
        frames = self._frames.get(phrase)
        if not frames:
            return None

        async def _iter() -> AsyncIterator[rtc.AudioFrame]:
            for frame in frames:
                yield frame

        return _iter()
