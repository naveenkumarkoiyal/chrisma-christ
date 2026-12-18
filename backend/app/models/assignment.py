"""Secret Santa Assignment ORM model with DB-enforced derangement constraints."""

from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.user import new_uuid, utcnow


class Assignment(Base):
    __tablename__ = "assignments"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_uuid)
    group_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("groups.id", ondelete="CASCADE"), nullable=False
    )
    giver_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    recipient_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    revealed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    group = relationship("Group", back_populates="assignments")
    conversation = relationship(
        "Conversation", back_populates="assignment", uselist=False, cascade="all, delete-orphan"
    )

    __table_args__ = (
        CheckConstraint("giver_id <> recipient_id", name="ck_assignments_no_self_assign"),
        UniqueConstraint("group_id", "giver_id", name="uq_assignments_group_giver"),
        UniqueConstraint("group_id", "recipient_id", name="uq_assignments_group_recipient"),
        Index("idx_assignments_group_giver", "group_id", "giver_id"),
        Index("idx_assignments_group_recipient", "group_id", "recipient_id"),
    )
