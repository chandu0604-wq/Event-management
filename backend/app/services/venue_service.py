from datetime import date, time
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.event import Event
from app.models.venue import Venue


def ensure_venue_available(
    db: Session,
    venue_id: int,
    event_date: date,
    start_time: time,
    end_time: time,
    requested_capacity: int,
    exclude_event_id: Optional[int] = None,
) -> Venue:
    """Validate venue existence, capacity, and absence of overlapping time slots."""
    venue = db.query(Venue).filter(Venue.id == venue_id, Venue.is_active == True).first()
    if not venue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected venue does not exist or is inactive",
        )

    if requested_capacity > venue.capacity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Event capacity ({requested_capacity}) exceeds venue '{venue.name}' capacity ({venue.capacity})",
        )

    if end_time <= start_time:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event end_time must be strictly after start_time",
        )

    # Overlap condition for intervals [A_start, A_end) and [B_start, B_end):
    # A_start < B_end AND A_end > B_start
    query = db.query(Event).filter(
        Event.venue_id == venue_id,
        Event.event_date == event_date,
        Event.start_time < end_time,
        Event.end_time > start_time,
    )
    if exclude_event_id is not None:
        query = query.filter(Event.id != exclude_event_id)

    conflict = query.first()
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Venue conflict: '{venue.name}' is already booked on {event_date.isoformat()} "
                f"from {conflict.start_time.strftime('%H:%M')} to {conflict.end_time.strftime('%H:%M')} "
                f"for '{conflict.name}'"
            ),
        )

    return venue
