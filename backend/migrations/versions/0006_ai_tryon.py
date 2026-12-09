"""Only manufacturer size charts persist; AI jobs and media default to temporary storage."""
from alembic import op
import sqlalchemy as sa
revision='0006'
down_revision='0005'
branch_labels=None
depends_on=None


def upgrade():
    op.create_table('garment_size_charts',sa.Column('id',sa.Integer,primary_key=True),sa.Column('clothing_item_id',sa.Integer,sa.ForeignKey('clothing_items.id'),nullable=False),sa.Column('size_label',sa.String(30),nullable=False),sa.Column('measurement_unit',sa.String(10),nullable=False),sa.Column('measurements',sa.JSON,nullable=False))
    op.create_index('ix_garment_size_charts_clothing_item_id','garment_size_charts',['clothing_item_id'])


def downgrade():
    op.drop_index('ix_garment_size_charts_clothing_item_id',table_name='garment_size_charts');op.drop_table('garment_size_charts')
