from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Venue(Base):
    __tablename__ = "venues"
    __table_args__ = (UniqueConstraint("college_id", "name", name="uq_venue_college_name"),)

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    capacity = Column(Integer, nullable=False)
    location = Column(String(255), nullable=False)
    amenities = Column(String(500), nullable=True)
    college_id = Column(Integer, ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False, index=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    college = relationship("College", back_populates="venues")
    events = relationship("Event", back_populates="venue")
