"""Reuse presentation reports; add opt-in preferences and practice plans."""
from alembic import op
import sqlalchemy as sa
revision='0005'
down_revision='0004'
branch_labels=None
depends_on=None


def upgrade():
    op.add_column('presentation_sessions',sa.Column('public_id',sa.String(64),nullable=True))
    op.add_column('presentation_sessions',sa.Column('session_type',sa.String(60),nullable=True))
    op.add_column('presentation_sessions',sa.Column('completed_at',sa.DateTime(timezone=True),nullable=True))
    op.create_index('ix_presentation_public_id','presentation_sessions',['public_id'],unique=True)
    op.create_index('ix_presentation_type_date','presentation_sessions',['session_type','started_at'])
    for table in ['presentation_settings','presentation_practice_plans']:
        op.create_table(table,sa.Column('id',sa.Integer,primary_key=True),sa.Column('values',sa.JSON,nullable=False),sa.Column('updated_at',sa.DateTime(timezone=True),nullable=True))


def downgrade():
    for table in ['presentation_practice_plans','presentation_settings']:op.drop_table(table)
    op.drop_index('ix_presentation_type_date',table_name='presentation_sessions')
    op.drop_index('ix_presentation_public_id',table_name='presentation_sessions')
    with op.batch_alter_table('presentation_sessions') as batch:
        for name in ['completed_at','session_type','public_id']:batch.drop_column(name)
