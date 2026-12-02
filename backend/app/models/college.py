from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class College(Base):
    __tablename__ = "colleges"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, unique=True)
    code = Column(String(32), nullable=False, unique=True, index=True)
    location = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    departments = relationship("Department", back_populates="college", cascade="all, delete-orphan")
    venues = relationship("Venue", back_populates="college", cascade="all, delete-orphan")
    users = relationship("User", back_populates="college")
    events = relationship("Event", back_populates="college")


class Department(Base):
    __tablename__ = "departments"
    __table_args__ = (UniqueConstraint("college_id", "code", name="uq_department_college_code"),)

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(180), nullable=False)
    code = Column(String(32), nullable=False, index=True)
    college_id = Column(Integer, ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    college = relationship("College", back_populates="departments")
    users = relationship("User", back_populates="department")
    events = relationship("Event", back_populates="department")
    gallery_items = relationship("GalleryItem", back_populates="department")
