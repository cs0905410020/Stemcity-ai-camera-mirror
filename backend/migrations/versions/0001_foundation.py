"""Initial schema: no camera frames or biometric records."""
from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    for table in ("clothing_items", "hairstyles", "accessories"):
        columns = [sa.Column("id", sa.Integer, primary_key=True), sa.Column("name", sa.String(120), nullable=False), sa.Column("asset_path", sa.String(500), nullable=False)]
        if table == "clothing_items":
            columns.append(sa.Column("category", sa.String(40), nullable=False))
        op.create_table(table, *columns)
    op.create_table("clothing_variants", sa.Column("id", sa.Integer, primary_key=True), sa.Column("clothing_id", sa.Integer, sa.ForeignKey("clothing_items.id"), nullable=False), sa.Column("properties", sa.JSON, nullable=False))
    op.create_table("mirror_settings", sa.Column("id", sa.Integer, primary_key=True), sa.Column("values", sa.JSON, nullable=False))
    op.create_table("presentation_sessions", sa.Column("id", sa.Integer, primary_key=True), sa.Column("started_at", sa.DateTime(timezone=True), nullable=False), sa.Column("summary", sa.JSON, nullable=False))
    op.create_table("presentation_feedback", sa.Column("id", sa.Integer, primary_key=True), sa.Column("session_id", sa.Integer, sa.ForeignKey("presentation_sessions.id"), nullable=False), sa.Column("feedback", sa.JSON, nullable=False))
    op.create_table("saved_outfits", sa.Column("id", sa.Integer, primary_key=True), sa.Column("name", sa.String(120), nullable=False), sa.Column("configuration", sa.JSON, nullable=False))


def downgrade():
    for table in ("saved_outfits", "presentation_feedback", "presentation_sessions", "mirror_settings", "clothing_variants", "accessories", "hairstyles", "clothing_items"):
        op.drop_table(table)
