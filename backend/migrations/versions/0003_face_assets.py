"""Extend existing hairstyle/accessory tables; add grooming, eyewear and variants."""
from alembic import op
import sqlalchemy as sa

revision = '0003'
down_revision = '0002'
branch_labels = None
depends_on = None


def metadata():
    columns = []
    for name, length in [('category',60),('subcategory',80),('thumbnail_path',500),('foreground_path',500),('background_path',500),('color_mask_path',500)]:
        columns.append(sa.Column(name, sa.String(length), nullable=False, server_default=''))
    for name, value in [('anchor_config','{}'),('transform_config','{}'),('rendering_config','{}'),('colors','[]')]:
        columns.append(sa.Column(name, sa.JSON, nullable=False, server_default=value))
    columns += [sa.Column('active',sa.Boolean,nullable=False,server_default=sa.true()),sa.Column('sort_order',sa.Integer,nullable=False,server_default='0')]
    for name in ['created_at','updated_at']:
        columns.append(sa.Column(name,sa.DateTime(timezone=True),nullable=True))
    return columns


def upgrade():
    for table in ['hairstyles','accessories']:
        for column in metadata():
            op.add_column(table,column)
        # SQLite cannot ADD COLUMN with a nonconstant current_timestamp default.
        op.execute(sa.text(f'UPDATE {table} SET created_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP'))
        # Preserve legacy rows but require authored metadata before exposing them.
        op.execute(sa.text(f'UPDATE {table} SET active=false'))
    for table in ['grooming_items','eyewear']:
        op.create_table(table,sa.Column('id',sa.Integer,primary_key=True),sa.Column('name',sa.String(120),nullable=False),sa.Column('asset_path',sa.String(500),nullable=False),*metadata())
    op.create_table('asset_variants',sa.Column('id',sa.Integer,primary_key=True),sa.Column('kind',sa.String(30),nullable=False),sa.Column('item_id',sa.Integer,nullable=False),sa.Column('name',sa.String(80),nullable=False),sa.Column('properties',sa.JSON,nullable=False))
    op.create_index('ix_asset_variants_kind','asset_variants',['kind'])
    op.create_index('ix_asset_variants_item_id','asset_variants',['item_id'])


def downgrade():
    for table in ['asset_variants','eyewear','grooming_items']:
        op.drop_table(table)
    for table in ['accessories','hairstyles']:
        with op.batch_alter_table(table) as batch:
            for column in reversed(metadata()):
                batch.drop_column(column.name)
