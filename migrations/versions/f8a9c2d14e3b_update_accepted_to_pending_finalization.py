"""Update Accepted score cards to pending_hr_finalization

Revision ID: f8a9c2d14e3b
Revises: ec65daf833bf
Create Date: 2025-11-26 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from datetime import datetime


# revision identifiers, used by Alembic.
revision = 'f8a9c2d14e3b'
down_revision = '2fbeca21a536'
branch_labels = None
depends_on = None


def upgrade():
    # Update all score cards with status 'Accepted' to 'pending_hr_finalization'
    # This ensures HR has final authority over all score cards
    op.execute("""
        UPDATE score_cards 
        SET status = 'pending_hr_finalization',
            updated_at = CURRENT_TIMESTAMP
        WHERE status = 'Accepted' 
        AND deleted_at IS NULL
    """)


def downgrade():
    # Rollback: change pending_hr_finalization back to Accepted
    op.execute("""
        UPDATE score_cards 
        SET status = 'Accepted',
            updated_at = CURRENT_TIMESTAMP
        WHERE status = 'pending_hr_finalization'
        AND deleted_at IS NULL
    """)

