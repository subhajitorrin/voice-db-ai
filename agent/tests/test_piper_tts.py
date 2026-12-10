import asyncio
from pathlib import Path

from voicedb_agent.config import settings
from voicedb_agent.voice.piper_tts import PiperTTS, load_piper_voice


def test_piper_voice_is_cached() -> None:
    models_dir = Path(settings.piper_models_dir)
    v1 = load_piper_voice(settings.piper_voice, models_dir, num_threads=2)
    v2 = load_piper_voice(settings.piper_voice, models_dir, num_threads=2)
    assert v1 is v2


def test_piper_tts_synthesizes_audio() -> None:
    tts_engine = PiperTTS(
        voice=settings.piper_voice,
        models_dir=settings.piper_models_dir,
        num_threads=settings.piper_num_threads,
        length_scale=settings.piper_length_scale,
    )

    async def _collect() -> bytes:
        async with tts_engine.synthesize("Hello! I am Julia, ready to help.") as stream:
            frame = await stream.collect()
            assert frame.sample_rate == tts_engine.sample_rate
            assert frame.num_channels == 1
            return bytes(frame.data)

    audio_bytes = asyncio.run(_collect())
    assert len(audio_bytes) > 0
