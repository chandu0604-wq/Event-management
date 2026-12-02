from datetime import datetime, timedelta, timezone
from typing import Optional
from app.models.event import Event
from app.models.registration import RegistrationStatus
from app.models.user import User
from app.schemas.auth import UserOut
from app.schemas.event import EventOut


def serialize_user(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        college_id=user.college_id,
        dept_id=user.dept_id,
        college_name=user.college.name if user.college else None,
        dept_name=user.department.name if user.department else None,
        dept_code=user.department.code if user.department else None,
        roll_no=user.roll_no,
        year=user.year,
        is_active=user.is_active,
        created_at=user.created_at,
    )


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def is_closing_soon(registration_deadline: datetime, now: Optional[datetime] = None) -> bool:
    now = now or datetime.now(timezone.utc)
    dl = _as_utc(registration_deadline)
    return now < dl <= (now + timedelta(hours=72))


def serialize_event(event: Event, current_user_id: Optional[int] = None) -> EventOut:
    active_regs = [r for r in event.registrations if r.status != RegistrationStatus.CANCELLED]
    registered_count = len(active_regs)
    spots_left = max(0, event.capacity - registered_count)
    is_registered = False
    if current_user_id is not None:
        is_registered = any(r.user_id == current_user_id for r in active_regs)

    return EventOut(
        id=event.id,
        name=event.name,
        description=event.description,
        type=event.type,
        event_date=event.event_date,
        start_time=event.start_time,
        end_time=event.end_time,
        registration_deadline=_as_utc(event.registration_deadline),
        venue_id=event.venue_id,
        venue_name=event.venue.name if event.venue else None,
        venue_location=event.venue.location if event.venue else None,
        capacity=event.capacity,
        registered_count=registered_count,
        spots_left=spots_left,
        closing_soon=is_closing_soon(event.registration_deadline),
        is_registered=is_registered,
        dept_id=event.dept_id,
        dept_name=event.department.name if event.department else None,
        dept_code=event.department.code if event.department else None,
        college_id=event.college_id,
        college_name=event.college.name if event.college else None,
        organizer_id=event.organizer_id,
        organizer_name=event.organizer.full_name if event.organizer else None,
        banner_url=event.banner_url,
        is_published=event.is_published,
        hackathon_id=event.hackathon.id if event.hackathon else None,
        created_at=event.created_at,
    )
