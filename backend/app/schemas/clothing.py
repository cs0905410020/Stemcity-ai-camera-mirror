from enum import Enum
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class Category(str, Enum):
    SHIRT = "shirt"
    T_SHIRT = "t-shirt"
    BLAZER = "blazer"
    JACKET = "jacket"


COLORS = ["White", "Black", "Blue", "Red", "Grey", "Green", "Navy Blue", "Beige"]
PATTERNS = ["Solid", "Stripes", "Checks", "Dotted", "Printed"]


class Point(BaseModel):
    model_config = ConfigDict(extra="forbid")
    x: float = Field(ge=0, le=1, allow_inf_nan=False)
    y: float = Field(ge=0, le=1, allow_inf_nan=False)


class Offset(BaseModel):
    model_config = ConfigDict(extra="forbid")
    x: float = Field(default=0, ge=-0.5, le=0.5, allow_inf_nan=False)
    y: float = Field(default=0, ge=-0.5, le=0.5, allow_inf_nan=False)


class GarmentAnchors(BaseModel):
    left_shoulder: Point
    right_shoulder: Point
    left_hip: Point
    right_hip: Point


class ClothingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    category: Category
    asset_path: str
    thumbnail_path: str
    mask_path: str
    colors: list[str]
    patterns: list[str]
    anchors: GarmentAnchors
    default_scale: float
    width_adjustment: float
    height_adjustment: float
    position_offset: Offset
    active: bool


class GarmentConfiguration(BaseModel):
    model_config = ConfigDict(extra="forbid")
    clothing_id: int = Field(gt=0)
    color: Literal["White", "Black", "Blue", "Red", "Grey", "Green", "Navy Blue", "Beige"] = "White"
    pattern: Literal["Solid", "Stripes", "Checks", "Dotted", "Printed"] = "Solid"
    width: float = Field(default=1, ge=0.7, le=1.4, allow_inf_nan=False)
    height: float = Field(default=1, ge=0.7, le=1.4, allow_inf_nan=False)
    offset: Offset = Field(default_factory=Offset)


class ConfiguredGarment(BaseModel):
    item: ClothingResponse
    configuration: GarmentConfiguration
    rendering: Literal["landmark-2d"] = "landmark-2d"
