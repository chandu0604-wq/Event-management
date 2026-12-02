import csv
from datetime import date, datetime, timedelta, timezone
from io import StringIO
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user, require_roles
from app.models.college import College, Department
from app.models.engagement import NotificationType
from app.models.event import Event, EventType
from app.models.hackathon import Hackathon, ProblemStatement
from app.models.registration import Registration, RegistrationStatus, Team
from app.models.user import User, UserRole
from app.routers.helpers import _as_utc, serialize_event
from app.schemas.event import EventCreate, EventOut, EventUpdate, RegistrationOut
from app.services.notification_service import notify_many
from app.services.venue_service import ensure_venue_available

router = APIRouter(prefix="/api/events", tags=["Events & Discovery"])


def _base_event_query(db: Session):
    return db.query(Event).options(
        joinedload(Event.venue),
        joinedload(Event.department),
        joinedload(Event.college),
        joinedload(Event.organizer),
        joinedload(Event.registrations),
        joinedload(Event.hackathon),
    )


@router.get("")
def list_events(
    q: Optional[str] = Query(default=None, description="Search event name, description, venue, or department"),
    type: Optional[EventType] = Query(default=None),
    college_id: Optional[int] = Query(default=None),
    dept_id: Optional[int] = Query(default=None),
    date_from: Optional[date] = Query(default=None),
    date_to: Optional[date] = Query(default=None),
    closing_soon: bool = Query(default=False),
    include_unpublished: bool = Query(default=False),
    organizer_only: bool = Query(default=False),
    sort: str = Query(default="date_asc", pattern="^(date_asc|deadline_asc|popular|newest)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=24, ge=1, le=100),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = _base_event_query(db)

    if not include_unpublished or not current_user or current_user.role == UserRole.STUDENT:
        query = query.filter(Event.is_published == True)

    if organizer_only and current_user:
        if current_user.role in (UserRole.ORGANIZER, UserRole.TEACHER):
            query = query.filter(Event.organizer_id == current_user.id)

    if type is not None:
        query = query.filter(Event.type == type)
    if college_id is not None:
        query = query.filter(Event.college_id == college_id)
    if dept_id is not None:
        query = query.filter(Event.dept_id == dept_id)
    if date_from is not None:
        query = query.filter(Event.event_date >= date_from)
    if date_to is not None:
        query = query.filter(Event.event_date <= date_to)

    if q:
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Event.name.ilike(pattern),
                Event.description.ilike(pattern),
            )
        )

    events = query.all()

    now = datetime.now(timezone.utc)
    if closing_soon:
        horizon = now + timedelta(hours=72)
        events = [e for e in events if now < _as_utc(e.registration_deadline) <= horizon]

    user_id = current_user.id if current_user else None
    serialized = [serialize_event(e, user_id) for e in events]

    if sort == "deadline_asc":
        serialized.sort(key=lambda x: x.registration_deadline)
    elif sort == "popular":
        serialized.sort(key=lambda x: x.registered_count, reverse=True)
    elif sort == "newest":
        serialized.sort(key=lambda x: x.created_at, reverse=True)
    else:
        serialized.sort(key=lambda x: (x.event_date, x.start_time))

    total = len(serialized)
    start = (page - 1) * limit
    end = start + limit
    return {
        "items": serialized[start:end],
        "total": total,
        "page": page,
        "limit": limit,
    }


@router.get("/my/registrations", response_model=List[RegistrationOut])
def get_my_registrations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    regs = (
        db.query(Registration)
        .options(
            joinedload(Registration.event).joinedload(Event.venue),
            joinedload(Registration.team),
            joinedload(Registration.user).joinedload(User.department),
        )
        .filter(Registration.user_id == current_user.id)
        .order_by(Registration.registered_at.desc())
        .all()
    )
    return [
        RegistrationOut(
            id=r.id,
            user_id=r.user_id,
            user_name=r.user.full_name if r.user else None,
            user_email=r.user.email if r.user else None,
            roll_no=r.user.roll_no if r.user else None,
            dept_code=r.user.department.code if r.user and r.user.department else None,
            event_id=r.event_id,
            event_name=r.event.name if r.event else None,
            event_type=r.event.type if r.event else None,
            event_date=r.event.event_date if r.event else None,
            venue_name=r.event.venue.name if r.event and r.event.venue else None,
            team_id=r.team_id,
            team_name=r.team.name if r.team else None,
            status=r.status,
            registered_at=r.registered_at,
            attended_at=r.attended_at,
        )
        for r in regs
    ]


@router.get("/{event_id}", response_model=EventOut)
def get_event(
    event_id: int,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    event = _base_event_query(db).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    return serialize_event(event, current_user.id if current_user else None)


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    current_user: User = Depends(require_roles(UserRole.ORGANIZER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)),
    db: Session = Depends(get_db),
):
    college = db.query(College).filter(College.id == payload.college_id).first()
    if not college:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="College not found")

    dept = db.query(Department).filter(Department.id == payload.dept_id).first()
    if not dept:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found")

    ensure_venue_available(
        db=db,
        venue_id=payload.venue_id,
        event_date=payload.event_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        requested_capacity=payload.capacity,
    )

    event = Event(
        name=payload.name.strip(),
        description=payload.description.strip(),
        type=payload.type,
        event_date=payload.event_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        registration_deadline=payload.registration_deadline,
        venue_id=payload.venue_id,
        capacity=payload.capacity,
        dept_id=payload.dept_id,
        college_id=payload.college_id,
        organizer_id=current_user.id,
        banner_url=payload.banner_url,
        is_published=payload.is_published,
    )
    db.add(event)
    db.flush()

    if payload.type == EventType.HACKATHON:
        hc = payload.hackathon_config
        hackathon = Hackathon(
            event_id=event.id,
            min_team_size=hc.min_team_size if hc else 2,
            max_team_size=hc.max_team_size if hc else 4,
            submission_deadline=hc.submission_deadline if hc else payload.registration_deadline,
            rules=hc.rules if hc else "Original work built during the hackathon window. Open-source libraries permitted.",
        )
        db.add(hackathon)
        db.flush()
        if hc and hc.problem_statements:
            for ps in hc.problem_statements:
                db.add(
                    ProblemStatement(
                        hackathon_id=hackathon.id,
                        code=ps.code.strip().upper(),
                        title=ps.title.strip(),
                        description=ps.description.strip(),
                        track=ps.track.strip(),
                        difficulty=ps.difficulty.strip(),
                    )
                )

    db.commit()
    created = _base_event_query(db).filter(Event.id == event.id).first()
    return serialize_event(created, current_user.id)


@router.patch("/{event_id}", response_model=EventOut)
def update_event(
    event_id: int,
    payload: EventUpdate,
    current_user: User = Depends(require_roles(UserRole.ORGANIZER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)),
    db: Session = Depends(get_db),
):
    event = _base_event_query(db).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    if current_user.role == UserRole.ORGANIZER and event.organizer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only edit events you organized")

    old_date = event.event_date
    old_start = event.start_time
    old_end = event.end_time
    old_venue_id = event.venue_id

    new_venue_id = payload.venue_id if payload.venue_id is not None else event.venue_id
    new_date = payload.event_date if payload.event_date is not None else event.event_date
    new_start = payload.start_time if payload.start_time is not None else event.start_time
    new_end = payload.end_time if payload.end_time is not None else event.end_time
    new_capacity = payload.capacity if payload.capacity is not None else event.capacity

    venue = ensure_venue_available(
        db=db,
        venue_id=new_venue_id,
        event_date=new_date,
        start_time=new_start,
        end_time=new_end,
        requested_capacity=new_capacity,
        exclude_event_id=event.id,
    )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(event, field, value)

    db.commit()

    schedule_changed = (
        new_date != old_date
        or new_start != old_start
        or new_end != old_end
        or new_venue_id != old_venue_id
    )
    if schedule_changed:
        participant_ids = [
            r.user_id
            for r in event.registrations
            if r.status != RegistrationStatus.CANCELLED
        ]
        if participant_ids:
            notify_many(
                db=db,
                user_ids=participant_ids,
                title=f"Schedule Update: {event.name}",
                message=(
                    f"{event.name} has been updated to {new_date.isoformat()} "
                    f"({new_start.strftime('%H:%M')}–{new_end.strftime('%H:%M')}) at {venue.name}."
                ),
                notif_type=NotificationType.SCHEDULE_CHANGE,
                link=f"/events/{event.id}",
            )

    updated = _base_event_query(db).filter(Event.id == event.id).first()
    return serialize_event(updated, current_user.id)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    current_user: User = Depends(require_roles(UserRole.ORGANIZER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    if current_user.role == UserRole.ORGANIZER and event.organizer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only delete events you organized")
    db.delete(event)
    db.commit()


@router.post("/{event_id}/register", response_model=RegistrationOut, status_code=status.HTTP_201_CREATED)
def register_for_event(
    event_id: int,
    team_id: Optional[int] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = _base_event_query(db).filter(Event.id == event_id, Event.is_published == True).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    now = datetime.now(timezone.utc)
    if _as_utc(event.registration_deadline) < now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Registration deadline has passed")

    existing = (
        db.query(Registration)
        .filter(Registration.user_id == current_user.id, Registration.event_id == event_id)
        .first()
    )
    if existing and existing.status != RegistrationStatus.CANCELLED:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already registered for this event")

    active_count = sum(1 for r in event.registrations if r.status != RegistrationStatus.CANCELLED)
    if active_count >= event.capacity:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Event has reached full capacity")

    if team_id is not None:
        team = db.query(Team).filter(Team.id == team_id, Team.event_id == event_id).first()
        if not team:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found for this event")

    if existing and existing.status == RegistrationStatus.CANCELLED:
        existing.status = RegistrationStatus.REGISTERED
        existing.team_id = team_id
        existing.registered_at = now
        reg = existing
    else:
        reg = Registration(
            user_id=current_user.id,
            event_id=event_id,
            team_id=team_id,
            status=RegistrationStatus.REGISTERED,
        )
        db.add(reg)

    db.commit()
    db.refresh(reg)

    return RegistrationOut(
        id=reg.id,
        user_id=reg.user_id,
        user_name=current_user.full_name,
        user_email=current_user.email,
        roll_no=current_user.roll_no,
        dept_code=current_user.department.code if current_user.department else None,
        event_id=event.id,
        event_name=event.name,
        event_type=event.type,
        event_date=event.event_date,
        venue_name=event.venue.name if event.venue else None,
        team_id=reg.team_id,
        status=reg.status,
        registered_at=reg.registered_at,
        attended_at=reg.attended_at,
    )


@router.delete("/{event_id}/register", status_code=status.HTTP_200_OK)
def cancel_registration(
    event_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reg = (
        db.query(Registration)
        .filter(
            Registration.user_id == current_user.id,
            Registration.event_id == event_id,
            Registration.status != RegistrationStatus.CANCELLED,
        )
        .first()
    )
    if not reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active registration not found")
    reg.status = RegistrationStatus.CANCELLED
    db.commit()
    return {"message": "Registration cancelled"}


@router.get("/{event_id}/participants", response_model=List[RegistrationOut])
def get_event_participants(
    event_id: int,
    current_user: User = Depends(
        require_roles(UserRole.ORGANIZER, UserRole.TEACHER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    regs = (
        db.query(Registration)
        .options(
            joinedload(Registration.user).joinedload(User.department),
            joinedload(Registration.team),
        )
        .filter(Registration.event_id == event_id, Registration.status != RegistrationStatus.CANCELLED)
        .order_by(Registration.registered_at.asc())
        .all()
    )

    return [
        RegistrationOut(
            id=r.id,
            user_id=r.user_id,
            user_name=r.user.full_name if r.user else None,
            user_email=r.user.email if r.user else None,
            roll_no=r.user.roll_no if r.user else None,
            dept_code=r.user.department.code if r.user and r.user.department else None,
            event_id=r.event_id,
            event_name=event.name,
            event_type=event.type,
            event_date=event.event_date,
            team_id=r.team_id,
            team_name=r.team.name if r.team else None,
            status=r.status,
            registered_at=r.registered_at,
            attended_at=r.attended_at,
        )
        for r in regs
    ]


@router.patch("/{event_id}/participants/{registration_id}/attend", response_model=RegistrationOut)
def mark_attended(
    event_id: int,
    registration_id: int,
    current_user: User = Depends(
        require_roles(UserRole.ORGANIZER, UserRole.TEACHER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    reg = (
        db.query(Registration)
        .options(joinedload(Registration.user).joinedload(User.department), joinedload(Registration.team))
        .filter(Registration.id == registration_id, Registration.event_id == event_id)
        .first()
    )
    if not reg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registration not found")

    reg.status = RegistrationStatus.ATTENDED
    reg.attended_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(reg)
    return RegistrationOut(
        id=reg.id,
        user_id=reg.user_id,
        user_name=reg.user.full_name if reg.user else None,
        user_email=reg.user.email if reg.user else None,
        roll_no=reg.user.roll_no if reg.user else None,
        dept_code=reg.user.department.code if reg.user and reg.user.department else None,
        event_id=reg.event_id,
        team_id=reg.team_id,
        team_name=reg.team.name if reg.team else None,
        status=reg.status,
        registered_at=reg.registered_at,
        attended_at=reg.attended_at,
    )


@router.get("/{event_id}/export-csv")
def export_participants_csv(
    event_id: int,
    current_user: User = Depends(
        require_roles(UserRole.ORGANIZER, UserRole.TEACHER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    regs = (
        db.query(Registration)
        .options(
            joinedload(Registration.user).joinedload(User.department),
            joinedload(Registration.team),
        )
        .filter(Registration.event_id == event_id, Registration.status != RegistrationStatus.CANCELLED)
        .order_by(Registration.registered_at.asc())
        .all()
    )

    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(["Registration ID", "Full Name", "Email", "Roll No", "Department", "Year", "Team", "Status", "Registered At"])
    for r in regs:
        u = r.user
        writer.writerow([
            r.id,
            u.full_name if u else "",
            u.email if u else "",
            u.roll_no or "" if u else "",
            u.department.code if u and u.department else "",
            u.year or "" if u else "",
            r.team.name if r.team else "Individual",
            r.status.value,
            r.registered_at.isoformat() if r.registered_at else "",
        ])

    output.seek(0)
    safe_name = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in event.name)[:40]
    headers = {"Content-Disposition": f'attachment; filename="campusx_{safe_name}_participants.csv"'}
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv", headers=headers)
