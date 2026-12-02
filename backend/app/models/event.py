import enum
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, Date, DateTime, Enum, ForeignKey, Integer, String, Text, Time
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class EventType(str, enum.Enum):
    HACKATHON = "hackathon"
    WORKSHOP = "workshop"
    SEMINAR = "seminar"
    SYMPOSIUM = "symposium"
    TECH_TALK = "tech_talk"
    CULTURAL = "cultural"


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(220), nullable=False, index=True)
    description = Column(Text, nullable=False)
    type = Column(Enum(EventType, name="event_type_enum"), nullable=False, index=True)

    event_date = Column(Date, nullable=False, index=True)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    registration_deadline = Column(DateTime(timezone=True), nullable=False, index=True)

    venue_id = Column(Integer, ForeignKey("venues.id", ondelete="RESTRICT"), nullable=False, index=True)
    capacity = Column(Integer, nullable=False)
    dept_id = Column(Integer, ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True)
    college_id = Column(Integer, ForeignKey("colleges.id", ondelete="RESTRICT"), nullable=False, index=True)
    organizer_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)

    banner_url = Column(String(500), nullable=True)
    is_published = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    venue = relationship("Venue", back_populates="events")
    department = relationship("Department", back_populates="events")
    college = relationship("College", back_populates="events")
    organizer = relationship("User", back_populates="organized_events", foreign_keys=[organizer_id])
    hackathon = relationship("Hackathon", back_populates="event", uselist=False, cascade="all, delete-orphan")
    registrations = relationship("Registration", back_populates="event", cascade="all, delete-orphan")
    teams = relationship("Team", back_populates="event", cascade="all, delete-orphan")
    gallery_items = relationship("GalleryItem", back_populates="event", cascade="all, delete-orphan")
    certificates = relationship("Certificate", back_populates="event", cascade="all, delete-orphan")
