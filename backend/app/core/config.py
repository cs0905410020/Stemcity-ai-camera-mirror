from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="MIRROR_", env_file=".env", extra="ignore")
    allowed_origins: list[str] = ["http://localhost:4091", "http://127.0.0.1:4091"]
    database_url: str = "sqlite:///./mirror.db"
    model_dir: Path = Path("models")
    max_clients: int = 2
    max_frame_bytes: int = 300_000
    max_frame_pixels: int = 640 * 480


settings = Settings()
