"""Configuration-only outfits/comparisons and opt-in assistant settings/history."""
from alembic import op
import sqlalchemy as sa
revision='0004'
down_revision='0003'
branch_labels=None
depends_on=None


def upgrade():
    op.add_column('saved_outfits',sa.Column('is_favorite',sa.Boolean,nullable=False,server_default=sa.false()))
    for name in ['created_at','updated_at']:op.add_column('saved_outfits',sa.Column(name,sa.DateTime(timezone=True),nullable=True))
    op.create_table('outfit_comparisons',sa.Column('id',sa.Integer,primary_key=True),sa.Column('name',sa.String(120),nullable=False),sa.Column('outfit_ids_json',sa.JSON,nullable=False),sa.Column('comparison_mode',sa.String(20),nullable=False),sa.Column('created_at',sa.DateTime(timezone=True),nullable=True),sa.Column('updated_at',sa.DateTime(timezone=True),nullable=True))
    op.create_table('assistant_settings',sa.Column('id',sa.Integer,primary_key=True),sa.Column('values',sa.JSON,nullable=False))
    op.create_table('assistant_sessions',sa.Column('id',sa.String(64),primary_key=True),sa.Column('messages',sa.JSON,nullable=False),sa.Column('created_at',sa.DateTime(timezone=True),nullable=True))


def downgrade():
    for table in ['assistant_sessions','assistant_settings','outfit_comparisons']:op.drop_table(table)
    with op.batch_alter_table('saved_outfits') as batch:
        for name in ['updated_at','created_at','is_favorite']:batch.drop_column(name)
