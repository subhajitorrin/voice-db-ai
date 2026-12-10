from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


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
    openai_model: str = Field(default="gpt-4o-mini")

    deepgram_api_key: str = Field(default="")
    deepgram_model: str = Field(default="nova-2")

    cartesia_api_key: str = Field(default="")
    cartesia_voice_id: str = Field(default="a0e99841-438c-4a64-b679-ae501e7d6091")

    database_url: str = Field(default="")
    read_only_mode: bool = Field(default=True)
    max_rows: int = Field(default=50)


settings = AgentSettings()
