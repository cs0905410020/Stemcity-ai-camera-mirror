from datetime import datetime, timezone
from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, String, Index
from sqlalchemy.orm import Mapped, mapped_column
from app.database.base import Base


class ClothingItem(Base):
    __tablename__ = "clothing_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(40))
    asset_path: Mapped[str] = mapped_column(String(500))
    thumbnail_path: Mapped[str] = mapped_column(String(500), default="")
    mask_path: Mapped[str] = mapped_column(String(500), default="")
    colors: Mapped[list] = mapped_column(JSON, default=list)
    patterns: Mapped[list] = mapped_column(JSON, default=list)
    anchors: Mapped[dict] = mapped_column(JSON, default=dict)
    default_scale: Mapped[float] = mapped_column(Float, default=1.0)
    width_adjustment: Mapped[float] = mapped_column(Float, default=1.0)
    height_adjustment: Mapped[float] = mapped_column(Float, default=1.0)
    position_offset: Mapped[dict] = mapped_column(JSON, default=lambda: {"x": 0, "y": 0})
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class ClothingVariant(Base):
    __tablename__ = "clothing_variants"
    id: Mapped[int] = mapped_column(primary_key=True)
    clothing_id: Mapped[int] = mapped_column(ForeignKey("clothing_items.id"))
    properties: Mapped[dict] = mapped_column(JSON, default=dict)


class AssetMetadata:
    category: Mapped[str] = mapped_column(String(60), default="")
    subcategory: Mapped[str] = mapped_column(String(80), default="")
    thumbnail_path: Mapped[str] = mapped_column(String(500), default="")
    foreground_path: Mapped[str] = mapped_column(String(500), default="")
    background_path: Mapped[str] = mapped_column(String(500), default="")
    color_mask_path: Mapped[str] = mapped_column(String(500), default="")
    anchor_config: Mapped[dict] = mapped_column(JSON, default=dict)
    transform_config: Mapped[dict] = mapped_column(JSON, default=dict)
    rendering_config: Mapped[dict] = mapped_column(JSON, default=dict)
    colors: Mapped[list] = mapped_column(JSON, default=list)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class Hairstyle(AssetMetadata, Base):
    __tablename__ = "hairstyles"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    asset_path: Mapped[str] = mapped_column(String(500))


class Accessory(AssetMetadata, Base):
    __tablename__ = "accessories"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    asset_path: Mapped[str] = mapped_column(String(500))


class GroomingItem(AssetMetadata, Base):
    __tablename__ = "grooming_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    asset_path: Mapped[str] = mapped_column(String(500))


class Eyewear(AssetMetadata, Base):
    __tablename__ = "eyewear"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    asset_path: Mapped[str] = mapped_column(String(500))


class AssetVariant(Base):
    __tablename__ = "asset_variants"
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(30), index=True)
    item_id: Mapped[int] = mapped_column(index=True)
    name: Mapped[str] = mapped_column(String(80))
    properties: Mapped[dict] = mapped_column(JSON, default=dict)


class MirrorSettings(Base):
    __tablename__ = "mirror_settings"
    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    values: Mapped[dict] = mapped_column(JSON, default=dict)


class PresentationSession(Base):
    __tablename__ = "presentation_sessions"
    __table_args__=(Index('ix_presentation_type_date','session_type','started_at'),Index('ix_presentation_public_id','public_id',unique=True))
    public_id:Mapped[str|None]=mapped_column(String(64),index=False)
    session_type:Mapped[str|None]=mapped_column(String(60))
    completed_at:Mapped[datetime|None]=mapped_column(DateTime(timezone=True))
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
    is_favorite:Mapped[bool]=mapped_column(Boolean,default=False)
    created_at:Mapped[datetime|None]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc))
    updated_at:Mapped[datetime|None]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc),onupdate=lambda:datetime.now(timezone.utc))


class OutfitComparison(Base):
    __tablename__='outfit_comparisons'
    id:Mapped[int]=mapped_column(primary_key=True)
    name:Mapped[str]=mapped_column(String(120))
    outfit_ids_json:Mapped[list]=mapped_column(JSON)
    comparison_mode:Mapped[str]=mapped_column(String(20))
    created_at:Mapped[datetime|None]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc))
    updated_at:Mapped[datetime|None]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc),onupdate=lambda:datetime.now(timezone.utc))


class AssistantSettings(Base):
    __tablename__='assistant_settings'
    id:Mapped[int]=mapped_column(primary_key=True,default=1)
    values:Mapped[dict]=mapped_column(JSON,default=dict)


class AssistantSession(Base):
    __tablename__='assistant_sessions'
    id:Mapped[str]=mapped_column(String(64),primary_key=True)
    messages:Mapped[list]=mapped_column(JSON,default=list)
    created_at:Mapped[datetime|None]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc))


class PresentationSettings(Base):
    __tablename__='presentation_settings'
    id:Mapped[int]=mapped_column(primary_key=True,default=1)
    values:Mapped[dict]=mapped_column(JSON,default=dict)
    updated_at:Mapped[datetime|None]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc),onupdate=lambda:datetime.now(timezone.utc))


class PresentationPracticePlan(Base):
    __tablename__='presentation_practice_plans'
    id:Mapped[int]=mapped_column(primary_key=True)
    values:Mapped[dict]=mapped_column(JSON,default=dict)
    updated_at:Mapped[datetime|None]=mapped_column(DateTime(timezone=True),default=lambda:datetime.now(timezone.utc),onupdate=lambda:datetime.now(timezone.utc))


class GarmentSizeChart(Base):
    __tablename__='garment_size_charts'
    id:Mapped[int]=mapped_column(primary_key=True)
    clothing_item_id:Mapped[int]=mapped_column(ForeignKey('clothing_items.id'),index=True)
    size_label:Mapped[str]=mapped_column(String(30))
    measurement_unit:Mapped[str]=mapped_column(String(10))
    measurements:Mapped[dict]=mapped_column(JSON,default=dict)
