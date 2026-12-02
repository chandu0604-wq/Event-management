from collections import defaultdict
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.college import College, Department
from app.models.engagement import Certificate, GalleryItem
from app.models.event import Event, EventType
from app.models.hackathon import Hackathon, HackathonSubmission
from app.models.registration import Registration, RegistrationStatus, Team
from app.models.user import User, UserRole
from app.models.venue import Venue
from app.routers.helpers import _as_utc

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/public")
def public_overview(db: Session = Depends(get_db)):
    total_events = db.query(Event).filter(Event.is_published == True).count()
    total_hackathons = db.query(Hackathon).count()
    total_registrations = (
        db.query(Registration).filter(Registration.status != RegistrationStatus.CANCELLED).count()
    )
    total_departments = db.query(Department).count()
    total_colleges = db.query(College).count()
    total_submissions = db.query(HackathonSubmission).count()

    now = datetime.now(timezone.utc)
    horizon = now + timedelta(hours=72)
    published_events = db.query(Event).filter(Event.is_published == True).all()
    closing_soon_count = sum(1 for e in published_events if now < _as_utc(e.registration_deadline) <= horizon)

    return {
        "total_events": total_events,
        "total_hackathons": total_hackathons,
        "total_registrations": total_registrations,
        "total_departments": total_departments,
        "total_colleges": total_colleges,
        "total_submissions": total_submissions,
        "closing_soon_count": closing_soon_count,
    }


@router.get("/dashboard")
def dashboard_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    events = (
        db.query(Event)
        .options(
            joinedload(Event.department),
            joinedload(Event.venue),
            joinedload(Event.registrations),
        )
        .order_by(Event.event_date.asc())
        .all()
    )

    if current_user.role == UserRole.ORGANIZER:
        relevant_events = [e for e in events if e.organizer_id == current_user.id] or events
    else:
        relevant_events = events

    reg_vs_capacity = []
    category_counts = defaultdict(int)
    dept_participation = defaultdict(lambda: {"events": 0, "registrations": 0})
    total_regs = 0
    total_cap = 0

    for ev in relevant_events:
        active_regs = sum(1 for r in ev.registrations if r.status != RegistrationStatus.CANCELLED)
        total_regs += active_regs
        total_cap += ev.capacity
        category_counts[ev.type.value] += 1
        dept_code = ev.department.code if ev.department else "GEN"
        dept_participation[dept_code]["events"] += 1
        dept_participation[dept_code]["registrations"] += active_regs

        reg_vs_capacity.append(
            {
                "event_id": ev.id,
                "name": ev.name[:22] + ("…" if len(ev.name) > 22 else ""),
                "full_name": ev.name,
                "registered": active_regs,
                "capacity": ev.capacity,
                "utilization": round((active_regs / ev.capacity) * 100, 1) if ev.capacity else 0,
            }
        )

    # Sort top 8 events by registrations for clean chart visualization
    reg_vs_capacity_top = sorted(reg_vs_capacity, key=lambda x: x["registered"], reverse=True)[:8]

    category_breakdown = [
        {"category": cat.replace("_", " ").title(), "count": count}
        for cat, count in category_counts.items()
    ]

    dept_stats = [
        {"dept": dept, "events": vals["events"], "registrations": vals["registrations"]}
        for dept, vals in dept_participation.items()
    ]

    # Student-specific quick metrics
    my_regs_count = (
        db.query(Registration)
        .filter(Registration.user_id == current_user.id, Registration.status != RegistrationStatus.CANCELLED)
        .count()
    )
    my_certs_count = db.query(Certificate).filter(Certificate.user_id == current_user.id).count()
    my_teams_count = db.query(Team).filter(Team.leader_id == current_user.id).count()

    # Admin counters
    total_users = db.query(User).filter(User.is_active == True).count()
    total_venues = db.query(Venue).filter(Venue.is_active == True).count()
    pending_gallery = db.query(GalleryItem).filter(GalleryItem.admin_approved == False).count()

    return {
        "summary": {
            "total_events": len(relevant_events),
            "total_registrations": total_regs,
            "total_capacity": total_cap,
            "overall_fill_rate": round((total_regs / total_cap) * 100, 1) if total_cap else 0,
            "total_users": total_users,
            "total_venues": total_venues,
            "pending_gallery": pending_gallery,
            "my_registrations": my_regs_count,
            "my_certificates": my_certs_count,
            "my_teams": my_teams_count,
        },
        "reg_vs_capacity": reg_vs_capacity_top,
        "category_breakdown": category_breakdown,
        "dept_stats": dept_stats,
    }
