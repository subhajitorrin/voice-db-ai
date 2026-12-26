from pathlib import Path
from dotenv import load_dotenv
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_AGENT_ENV = Path(__file__).resolve().parents[2] / ".env"
_ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"
if _AGENT_ENV.exists():
    load_dotenv(_AGENT_ENV, override=False)
if _ROOT_ENV.exists():
    load_dotenv(_ROOT_ENV, override=False)


class AgentSettings(BaseSettings):
    """Runtime configuration for the VoiceDB AI Python agent worker."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    livekit_url: str = Field(default="")
    livekit_api_key: str = Field(default="")
    livekit_api_secret: str = Field(default="")

    openai_api_key: str = Field(default="")
    openai_model: str = Field(default="openai/gpt-4o-mini")

    openrouter_api_key: str = Field(default="")
    openrouter_base_url: str = Field(default="https://openrouter.ai/api/v1")
    jev_model: str = Field(default="typesafe/jev-1.14")

    deepgram_api_key: str = Field(default="")
    deepgram_model: str = Field(default="nova-3")

    piper_voice: str = Field(default="en_US-kristin-medium")
    piper_models_dir: str = Field(
        default=str(Path(__file__).resolve().parents[2] / "models" / "piper")
    )
    piper_num_threads: int = Field(default=2)
    piper_length_scale: float = Field(default=0.85)

    database_url: str = Field(default="")
    read_only_mode: bool = Field(default=True)
    max_rows: int = Field(default=50)


settings = AgentSettings()
