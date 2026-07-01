"""initial schema

Revision ID: 0001_initial
Revises:
Create Date: 2026-07-01

绿地基线迁移:先创建 pgvector 扩展,再由 SQLAlchemy metadata 建全部表。
后续变更走 alembic autogenerate 生成的增量迁移。
"""

from alembic import op

from app.models import Base

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
    op.execute("DROP EXTENSION IF EXISTS vector")
