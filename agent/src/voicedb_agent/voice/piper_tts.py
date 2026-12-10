from __future__ import annotations

import asyncio
import logging
import os
import threading
from pathlib import Path
from typing import TYPE_CHECKING

import onnxruntime
from livekit.agents import APIConnectOptions, DEFAULT_API_CONNECT_OPTIONS, tts, utils
from piper_tts import PiperVoice, SynthesisConfig
from piper_tts.config import PiperConfig
from piper_tts.download_voices import download_voice
from piper_tts.voice import ESPEAK_DATA_DIR

if TYPE_CHECKING:
    from collections.abc import Iterator

logger = logging.getLogger("voicedb.piper_tts")

_VOICE_CACHE: dict[tuple[str, str, int], PiperVoice] = {}
_CACHE_LOCK = threading.Lock()


def _resolve_model_paths(voice: str, models_dir: Path) -> tuple[Path, Path]:
    """Return paths to the ONNX model and its JSON config, downloading if missing."""
    models_dir.mkdir(parents=True, exist_ok=True)
    model_path = models_dir / f"{voice}.onnx"
    config_path = models_dir / f"{voice}.onnx.json"

    if not model_path.exists() or not config_path.exists():
        logger.info("Downloading Piper voice '%s' to %s...", voice, models_dir)
        download_voice(voice, models_dir)

    if not model_path.exists() or not config_path.exists():
        raise FileNotFoundError(
            f"Piper voice files not found for '{voice}' in {models_dir}"
        )

    return model_path, config_path


def load_piper_voice(
    voice: str,
    models_dir: Path,
    *,
    num_threads: int = 2,
) -> PiperVoice:
    """Load and cache a CPU-optimized PiperVoice ONNX session."""
    resolved_dir = models_dir.resolve()
    effective_threads = max(1, min(num_threads, os.cpu_count() or 2))
    cache_key = (voice, str(resolved_dir), effective_threads)

    with _CACHE_LOCK:
        cached = _VOICE_CACHE.get(cache_key)
        if cached is not None:
            return cached

        model_path, config_path = _resolve_model_paths(voice, resolved_dir)
        with config_path.open("r", encoding="utf-8") as f:
            import json

            config_dict = json.load(f)

        # Tune ONNX Runtime for low-end CPUs: avoid thread thrashing and spin-waiting.
        sess_options = onnxruntime.SessionOptions()
        sess_options.intra_op_num_threads = effective_threads
        sess_options.inter_op_num_threads = 1
        sess_options.execution_mode = onnxruntime.ExecutionMode.ORT_SEQUENTIAL
        sess_options.graph_optimization_level = (
            onnxruntime.GraphOptimizationLevel.ORT_ENABLE_ALL
        )
        sess_options.enable_cpu_mem_arena = True
        sess_options.enable_mem_pattern = True

        session = onnxruntime.InferenceSession(
            str(model_path),
            sess_options=sess_options,
            providers=["CPUExecutionProvider"],
        )

        loaded = PiperVoice(
            config=PiperConfig.from_dict(config_dict),
            session=session,
            espeak_data_dir=Path(ESPEAK_DATA_DIR),
            download_dir=resolved_dir,
        )
        _VOICE_CACHE[cache_key] = loaded
        logger.info(
            "Loaded Piper voice '%s' (sample_rate=%dHz, threads=%d)",
            voice,
            loaded.config.sample_rate,
            effective_threads,
        )
        return loaded


class PiperTTS(tts.TTS):
    """Local, CPU-optimized Piper TTS provider for LiveKit Agents."""

    def __init__(
        self,
        *,
        voice: str = "en_US-kristin-medium",
        models_dir: str | Path = Path(__file__).resolve().parents[3] / "models" / "piper",
        num_threads: int = 2,
        length_scale: float = 0.85,
        noise_scale: float = 0.72,
        noise_w_scale: float = 0.85,
        volume: float = 1.0,
    ) -> None:
        self._voice_name = voice
        self._models_dir = Path(models_dir)
        self._num_threads = num_threads
        self._syn_config = SynthesisConfig(
            length_scale=length_scale,
            noise_scale=noise_scale,
            noise_w_scale=noise_w_scale,
            normalize_audio=True,
            volume=volume,
        )
        self._voice = load_piper_voice(
            self._voice_name,
            self._models_dir,
            num_threads=self._num_threads,
        )

        super().__init__(
            capabilities=tts.TTSCapabilities(streaming=False),
            sample_rate=self._voice.config.sample_rate,
            num_channels=1,
        )

    @property
    def model(self) -> str:
        return self._voice_name

    @property
    def provider(self) -> str:
        return "piper-local"

    def synthesize(
        self,
        text: str,
        *,
        conn_options: APIConnectOptions = DEFAULT_API_CONNECT_OPTIONS,
    ) -> PiperChunkedStream:
        return PiperChunkedStream(
            tts=self,
            input_text=text,
            conn_options=conn_options,
            voice=self._voice,
            syn_config=self._syn_config,
        )


class PiperChunkedStream(tts.ChunkedStream):
    """Streams sentence-level PCM chunks from Piper without blocking the event loop."""

    def __init__(
        self,
        *,
        tts: PiperTTS,
        input_text: str,
        conn_options: APIConnectOptions,
        voice: PiperVoice,
        syn_config: SynthesisConfig,
    ) -> None:
        super().__init__(tts=tts, input_text=input_text, conn_options=conn_options)
        self._voice = voice
        self._syn_config = syn_config

    async def _run(self, output_emitter: tts.AudioEmitter) -> None:
        text = self._input_text.strip()
        request_id = utils.shortuuid()

        output_emitter.initialize(
            request_id=request_id,
            sample_rate=self._tts.sample_rate,
            num_channels=self._tts.num_channels,
            mime_type="audio/pcm",
            frame_size_ms=200,
        )

        if not text:
            return

        loop = asyncio.get_running_loop()
        chunk_queue: asyncio.Queue[bytes | None] = asyncio.Queue()
        cancel_event = threading.Event()
        worker_error: list[BaseException] = []

        def _synthesize_worker() -> None:
            try:
                chunks: Iterator = self._voice.synthesize(
                    text, syn_config=self._syn_config
                )
                for chunk in chunks:
                    if cancel_event.is_set():
                        break
                    pcm = chunk.audio_int16_bytes
                    if pcm:
                        loop.call_soon_threadsafe(chunk_queue.put_nowait, pcm)
            except BaseException as exc:  # pragma: no cover - surfaced to async caller
                worker_error.append(exc)
            finally:
                loop.call_soon_threadsafe(chunk_queue.put_nowait, None)

        worker_future = loop.run_in_executor(None, _synthesize_worker)
        try:
            while True:
                pcm_bytes = await chunk_queue.get()
                if pcm_bytes is None:
                    break
                output_emitter.push(pcm_bytes)
                output_emitter.flush()
        finally:
            cancel_event.set()
            await worker_future

        if worker_error:
            raise worker_error[0]
