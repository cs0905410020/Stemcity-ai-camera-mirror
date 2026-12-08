from datetime import datetime, timezone
from sqlalchemy import JSON, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column
from app.database.base import Base


class ClothingItem(Base):
    __tablename__ = "clothing_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(40))
    asset_path: Mapped[str] = mapped_column(String(500))


class ClothingVariant(Base):
    __tablename__ = "clothing_variants"
    id: Mapped[int] = mapped_column(primary_key=True)
    clothing_id: Mapped[int] = mapped_column(ForeignKey("clothing_items.id"))
    properties: Mapped[dict] = mapped_column(JSON, default=dict)


class Hairstyle(Base):
    __tablename__ = "hairstyles"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    asset_path: Mapped[str] = mapped_column(String(500))


class Accessory(Base):
    __tablename__ = "accessories"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    asset_path: Mapped[str] = mapped_column(String(500))


class MirrorSettings(Base):
    __tablename__ = "mirror_settings"
    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    values: Mapped[dict] = mapped_column(JSON, default=dict)


class PresentationSession(Base):
    __tablename__ = "presentation_sessions"
    id: Mapped[int] = mapped_column(primary_key=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    summary: Mapped[dict] = mapped_column(JSON, default=dict)


class PresentationFeedback(Base):
    __tablename__ = "presentation_feedback"
    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("presentation_sessions.id"))
    feedback: Mapped[dict] = mapped_column(JSON, default=dict)


class SavedOutfit(Base):
    __tablename__ = "saved_outfits"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    configuration: Mapped[dict] = mapped_column(JSON, default=dict)
