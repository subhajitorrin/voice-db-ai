import asyncio

from voicedb_agent.config import settings
from voicedb_agent.voice.fillers import (
    ACK_PHRASES,
    FillerAudioCache,
    SpeechCooldown,
    describe_sql_milestone,
)
from voicedb_agent.voice.piper_tts import PiperTTS


def test_speech_cooldown_prevents_overlap() -> None:
    cd = SpeechCooldown(min_interval_sec=5.0)
    assert cd.try_acquire() is True
    assert cd.try_acquire() is False
    assert cd.try_acquire(min_interval_sec=0.0) is True


def test_describe_sql_milestone() -> None:
    assert describe_sql_milestone("sql_generated", {"sql": "SELECT 1"}) is not None
    create_msg = describe_sql_milestone("query_results", {"sql": "CREATE TABLE t (id INT)"})
    assert create_msg is not None and "table" in create_msg.lower()
    insert_msg = describe_sql_milestone("query_results", {"sql": "INSERT INTO t VALUES (1)"})
    assert insert_msg is not None
    assert describe_sql_milestone("agent_state", {}) is None


def test_filler_audio_cache_warms_up() -> None:
    tts_engine = PiperTTS(
        voice=settings.piper_voice,
        models_dir=settings.piper_models_dir,
        num_threads=settings.piper_num_threads,
        length_scale=settings.piper_length_scale,
    )
    cache = FillerAudioCache()

    async def _run() -> int:
        await cache.warm_up(tts_engine)
        audio_iter = cache.get_audio_iter(ACK_PHRASES[0])
        assert audio_iter is not None
        frames = [frame async for frame in audio_iter]
        return len(frames)

    assert asyncio.run(_run()) > 0
