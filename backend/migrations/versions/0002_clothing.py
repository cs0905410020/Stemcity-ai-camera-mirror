"""Extend existing clothing items without replacing the initial schema."""
from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    for name in ("thumbnail_path", "mask_path"):
        op.add_column("clothing_items", sa.Column(name, sa.String(500), nullable=False, server_default=""))
    anchors = '{"right_shoulder":{"x":0.3,"y":0.2},"left_shoulder":{"x":0.7,"y":0.2},"right_hip":{"x":0.34,"y":0.87},"left_hip":{"x":0.66,"y":0.87}}'
    for name, default in (("colors", "[]"), ("patterns", "[]"), ("anchors", anchors), ("position_offset", '{"x":0,"y":0}')):
        op.add_column("clothing_items", sa.Column(name, sa.JSON, nullable=False, server_default=default))
    for name in ("default_scale", "width_adjustment", "height_adjustment"):
        op.add_column("clothing_items", sa.Column(name, sa.Float, nullable=False, server_default="1"))
    op.add_column("clothing_items", sa.Column("active", sa.Boolean, nullable=False, server_default=sa.true()))


def downgrade():
    with op.batch_alter_table("clothing_items") as batch:
        for name in ("active", "position_offset", "height_adjustment", "width_adjustment", "default_scale", "anchors", "patterns", "colors", "mask_path", "thumbnail_path"):
            batch.drop_column(name)
