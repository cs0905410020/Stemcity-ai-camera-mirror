"""Original procedural development garments (CC0); never camera/demo imagery."""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.database.base import SessionLocal
from app.models.entities import ClothingItem, ClothingVariant
from app.schemas.clothing import COLORS, PATTERNS
from sqlalchemy import select

# Shared category-level anchors, expressed in unmirrored garment image space.
ANCHORS = {"right_shoulder": {"x": .30, "y": .20}, "left_shoulder": {"x": .70, "y": .20},
           "right_hip": {"x": .34, "y": .87}, "left_hip": {"x": .66, "y": .87}}


def generate(category: str, target: Path):
    size = 768
    mask = Image.new('L', (size, size), 0)
    draw = ImageDraw.Draw(mask)
    short = category == 't-shirt'
    points = [(305, 95), (230, 153), (135, 185), (72, 350 if short else 635),
              (167, 376 if short else 660), (221, 294), (220, 705), (548, 705),
              (547, 294), (601, 376 if short else 660), (696, 350 if short else 635),
              (633, 185), (538, 153), (463, 95), (432, 132), (336, 132)]
    draw.polygon(points, fill=255)
    draw.ellipse((305, 60, 463, 185), fill=0)
    y, x = np.mgrid[0:size, 0:size]
    rng = np.random.default_rng(42)
    # Neutral luminance texture survives multiply-based recoloring.
    shade = 232 + 13*np.sin(x/54) - 24*np.exp(-((x-240)/24)**2) - 22*np.exp(-((x-535)/26)**2) + rng.normal(0, 1.5, (size, size))
    rgba = np.dstack([np.clip(shade, 0, 255).astype('uint8')]*3 + [np.asarray(mask)])
    image = Image.fromarray(rgba, 'RGBA')
    details = Image.new('RGBA', image.size)
    d = ImageDraw.Draw(details)
    seam = (110, 110, 110, 110)
    d.line([(230, 180), (250, 650)], fill=seam, width=3)
    d.line([(538, 180), (518, 650)], fill=seam, width=3)
    d.line([(225, 690), (543, 690)], fill=seam, width=3)
    if category != 't-shirt':
        d.line([(384, 170), (384, 700)], fill=(110, 110, 110, 160), width=5)
        for cy in range(230, 660, 70):
            d.ellipse((390, cy, 398, cy+8), fill=(75, 75, 75, 210))
        d.polygon([(305, 95), (384, 185), (335, 240), (285, 150)], fill=(170, 170, 170, 220))
        d.polygon([(463, 95), (384, 185), (433, 240), (483, 150)], fill=(185, 185, 185, 220))
    if category in ('blazer', 'jacket'):
        d.line([(384, 190), (320, 350), (384, 440), (448, 350), (384, 190)], fill=seam, width=10)
        for px in (260, 450):
            d.line([(px, 510), (px+60, 510)], fill=seam, width=7)
    details.putalpha(Image.fromarray(np.minimum(np.asarray(details.getchannel('A')), np.asarray(mask))))
    image = Image.alpha_composite(image, details)
    image.save(target / f'{category}.png', optimize=True)
    mask.save(target / f'{category}-mask.png', optimize=True)
    image.thumbnail((192, 192))
    image.save(target / f'{category}-thumb.png', optimize=True)


def seed():
    target = ROOT / 'assets' / 'clothing'
    target.mkdir(parents=True, exist_ok=True)
    names = {'shirt': 'Everyday Oxford', 't-shirt': 'Essential Crew', 'blazer': 'City Blazer', 'jacket': 'Studio Jacket'}
    with SessionLocal() as db:
        for category, name in names.items():
            generate(category, target)
            path = f'/assets/clothing/{category}.png'
            if db.scalar(select(ClothingItem).where(ClothingItem.asset_path == path)):
                continue
            item = ClothingItem(name=name, category=category, asset_path=path,
                thumbnail_path=f'/assets/clothing/{category}-thumb.png', mask_path=f'/assets/clothing/{category}-mask.png',
                colors=COLORS, patterns=PATTERNS, anchors=ANCHORS, default_scale=1,
                width_adjustment=1, height_adjustment=1, position_offset={'x': 0, 'y': 0}, active=True)
            db.add(item)
            db.flush()
            db.add(ClothingVariant(clothing_id=item.id, properties={'recolor': 'multiply', 'patterns': PATTERNS, 'license': 'CC0-1.0'}))
        db.commit()
    print('Original sample clothing generated; catalogue seeded idempotently.')


if __name__ == '__main__':
    seed()
