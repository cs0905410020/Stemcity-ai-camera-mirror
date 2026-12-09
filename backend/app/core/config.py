from pathlib import Path
from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="MIRROR_", env_file=".env", extra="ignore")
    allowed_origins: list[str] = ["http://localhost:4091", "http://127.0.0.1:4091"]
    allowed_hosts: list[str] = ["localhost", "127.0.0.1"]
    database_url: str = "sqlite:///./mirror.db"
    model_dir: Path = Path("models")
    max_clients: int = 2
    max_frame_bytes: int = 300_000
    max_frame_pixels: int = 640 * 480
    model_delegate:Literal['CPU','GPU']='CPU'
    whisper_enabled:bool=False
    whisper_model_path:str='models/whisper'
    local_tts_enabled:bool=False
    ollama_model:str='llama3.2'
    external_llm_base_url:str=''
    external_llm_model:str=''
    external_llm_api_key:str=''
    ai_enabled:bool=False
    ai_deployment:Literal['development','commercial']='development'
    ai_python:Path=Path('.venv-ai/Scripts/python.exe')
    ai_weights:Path=Path('models/fashn-vton-1.5')
    ai_device:Literal['cpu','cuda']='cpu'
    ai_allow_cpu:bool=False
    ai_remote_url:str=''
    ai_remote_key:str=''
    ai_external_key:str=''
    ai_external_terms_reviewed:bool=False
    ai_temp_dir:Path=Path('.runtime/ai')
    ai_job_timeout:int=Field(default=600,ge=30,le=3600)
    ai_retention_seconds:int=Field(default=600,ge=60,le=1800)


settings = Settings()
