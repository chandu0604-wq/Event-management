from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import hash_password, require_roles
from app.models.college import College, Department
from app.models.event import Event
from app.models.user import User, UserRole
from app.models.venue import Venue
from app.routers.helpers import serialize_user
from app.schemas.auth import UserCreateAdmin, UserOut, UserUpdateAdmin
from app.schemas.college import (
    CollegeCreate,
    CollegeOut,
    CollegeUpdate,
    DepartmentCreate,
    DepartmentOut,
    DepartmentUpdate,
    VenueCreate,
    VenueOut,
    VenueUpdate,
)

router = APIRouter(tags=["Metadata & Admin CRUD"])


# --- Public Metadata Endpoints (Used by Discovery filters & forms) ---


@router.get("/api/meta/colleges", response_model=List[CollegeOut])
def list_colleges(db: Session = Depends(get_db)):
    return db.query(College).order_by(College.name.asc()).all()


@router.get("/api/meta/departments", response_model=List[DepartmentOut])
def list_departments(college_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    q = db.query(Department).options(joinedload(Department.college))
    if college_id is not None:
        q = q.filter(Department.college_id == college_id)
    depts = q.order_by(Department.code.asc()).all()
    return [
        DepartmentOut(
            id=d.id,
            name=d.name,
            code=d.code,
            college_id=d.college_id,
            college_name=d.college.name if d.college else None,
            created_at=d.created_at,
        )
        for d in depts
    ]


@router.get("/api/meta/venues", response_model=List[VenueOut])
def list_venues(
    college_id: Optional[int] = Query(default=None),
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    q = db.query(Venue).options(joinedload(Venue.college))
    if college_id is not None:
        q = q.filter(Venue.college_id == college_id)
    if not include_inactive:
        q = q.filter(Venue.is_active == True)
    venues = q.order_by(Venue.name.asc()).all()
    return [
        VenueOut(
            id=v.id,
            name=v.name,
            capacity=v.capacity,
            location=v.location,
            amenities=v.amenities,
            college_id=v.college_id,
            college_name=v.college.name if v.college else None,
            is_active=v.is_active,
            created_at=v.created_at,
        )
        for v in venues
    ]


@router.get("/api/venues/{venue_id}/schedule")
def get_venue_schedule(venue_id: int, db: Session = Depends(get_db)):
    venue = db.query(Venue).filter(Venue.id == venue_id).first()
    if not venue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Venue not found")
    events = (
        db.query(Event)
        .filter(Event.venue_id == venue_id)
        .order_by(Event.event_date.asc(), Event.start_time.asc())
        .all()
    )
    return {
        "venue_id": venue.id,
        "venue_name": venue.name,
        "bookings": [
            {
                "event_id": e.id,
                "event_name": e.name,
                "event_date": e.event_date.isoformat(),
                "start_time": e.start_time.strftime("%H:%M"),
                "end_time": e.end_time.strftime("%H:%M"),
            }
            for e in events
        ],
    }


# --- Admin CRUD: Colleges ---


@router.post("/api/admin/colleges", response_model=CollegeOut, status_code=status.HTTP_201_CREATED)
def create_college(
    payload: CollegeCreate,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    exists = db.query(College).filter((College.name == payload.name) | (College.code == payload.code.upper())).first()
    if exists:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="College name or code already exists")
    college = College(name=payload.name.strip(), code=payload.code.strip().upper(), location=payload.location.strip())
    db.add(college)
    db.commit()
    db.refresh(college)
    return college


@router.patch("/api/admin/colleges/{college_id}", response_model=CollegeOut)
def update_college(
    college_id: int,
    payload: CollegeUpdate,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    college = db.query(College).filter(College.id == college_id).first()
    if not college:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="College not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(college, k, v.strip().upper() if k == "code" else v.strip())
    db.commit()
    db.refresh(college)
    return college


@router.delete("/api/admin/colleges/{college_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_college(
    college_id: int,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN)),
    db: Session = Depends(get_db),
):
    college = db.query(College).filter(College.id == college_id).first()
    if not college:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="College not found")
    db.delete(college)
    db.commit()


# --- Admin CRUD: Departments ---


@router.post("/api/admin/departments", response_model=DepartmentOut, status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreate,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    college = db.query(College).filter(College.id == payload.college_id).first()
    if not college:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="College not found")
    dup = (
        db.query(Department)
        .filter(Department.college_id == payload.college_id, Department.code == payload.code.strip().upper())
        .first()
    )
    if dup:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Department code already exists in this college")
    dept = Department(name=payload.name.strip(), code=payload.code.strip().upper(), college_id=payload.college_id)
    db.add(dept)
    db.commit()
    db.refresh(dept)
    return DepartmentOut(
        id=dept.id,
        name=dept.name,
        code=dept.code,
        college_id=dept.college_id,
        college_name=college.name,
        created_at=dept.created_at,
    )


@router.patch("/api/admin/departments/{dept_id}", response_model=DepartmentOut)
def update_department(
    dept_id: int,
    payload: DepartmentUpdate,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    dept = db.query(Department).options(joinedload(Department.college)).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        if k == "code":
            setattr(dept, k, v.strip().upper())
        elif isinstance(v, str):
            setattr(dept, k, v.strip())
        else:
            setattr(dept, k, v)
    db.commit()
    db.refresh(dept)
    return DepartmentOut(
        id=dept.id,
        name=dept.name,
        code=dept.code,
        college_id=dept.college_id,
        college_name=dept.college.name if dept.college else None,
        created_at=dept.created_at,
    )


@router.delete("/api/admin/departments/{dept_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_department(
    dept_id: int,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found")
    db.delete(dept)
    db.commit()


# --- Admin CRUD: Venues ---


@router.post("/api/admin/venues", response_model=VenueOut, status_code=status.HTTP_201_CREATED)
def create_venue(
    payload: VenueCreate,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    college = db.query(College).filter(College.id == payload.college_id).first()
    if not college:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="College not found")
    dup = (
        db.query(Venue)
        .filter(Venue.college_id == payload.college_id, Venue.name == payload.name.strip())
        .first()
    )
    if dup:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Venue already exists in this college")
    venue = Venue(
        name=payload.name.strip(),
        capacity=payload.capacity,
        location=payload.location.strip(),
        amenities=payload.amenities,
        college_id=payload.college_id,
        is_active=payload.is_active,
    )
    db.add(venue)
    db.commit()
    db.refresh(venue)
    return VenueOut(
        id=venue.id,
        name=venue.name,
        capacity=venue.capacity,
        location=venue.location,
        amenities=venue.amenities,
        college_id=venue.college_id,
        college_name=college.name,
        is_active=venue.is_active,
        created_at=venue.created_at,
    )


@router.patch("/api/admin/venues/{venue_id}", response_model=VenueOut)
def update_venue(
    venue_id: int,
    payload: VenueUpdate,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    venue = db.query(Venue).options(joinedload(Venue.college)).filter(Venue.id == venue_id).first()
    if not venue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Venue not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(venue, k, v.strip() if isinstance(v, str) else v)
    db.commit()
    db.refresh(venue)
    return VenueOut(
        id=venue.id,
        name=venue.name,
        capacity=venue.capacity,
        location=venue.location,
        amenities=venue.amenities,
        college_id=venue.college_id,
        college_name=venue.college.name if venue.college else None,
        is_active=venue.is_active,
        created_at=venue.created_at,
    )


@router.delete("/api/admin/venues/{venue_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_venue(
    venue_id: int,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    venue = db.query(Venue).filter(Venue.id == venue_id).first()
    if not venue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Venue not found")
    has_events = db.query(Event).filter(Event.venue_id == venue_id).first()
    if has_events:
        venue.is_active = False
        db.commit()
        return
    db.delete(venue)
    db.commit()


# --- Admin CRUD: Users (Teachers, Organizers, Admins, Students) ---


@router.get("/api/admin/users", response_model=List[UserOut])
def list_users(
    role: Optional[UserRole] = Query(default=None),
    dept_id: Optional[int] = Query(default=None),
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    q = db.query(User).options(joinedload(User.college), joinedload(User.department))
    if role is not None:
        q = q.filter(User.role == role)
    if dept_id is not None:
        q = q.filter(User.dept_id == dept_id)
    users = q.order_by(User.created_at.desc()).all()
    return [serialize_user(u) for u in users]


@router.post("/api/admin/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user_admin(
    payload: UserCreateAdmin,
    admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    if payload.role == UserRole.SUPER_ADMIN and admin.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only Super Admin can create Super Admins")
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    if payload.roll_no and db.query(User).filter(User.roll_no == payload.roll_no.strip().upper()).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Roll No already registered")

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        college_id=payload.college_id,
        dept_id=payload.dept_id,
        roll_no=payload.roll_no.strip().upper() if payload.roll_no else None,
        year=payload.year,
        is_active=True,
    )
    db.add(user)
    db.commit()
    loaded = (
        db.query(User)
        .options(joinedload(User.college), joinedload(User.department))
        .filter(User.id == user.id)
        .first()
    )
    return serialize_user(loaded)


@router.patch("/api/admin/users/{user_id}", response_model=UserOut)
def update_user_admin(
    user_id: int,
    payload: UserUpdateAdmin,
    admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .options(joinedload(User.college), joinedload(User.department))
        .filter(User.id == user_id)
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if payload.role == UserRole.SUPER_ADMIN and admin.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only Super Admin can assign Super Admin role")

    for k, v in payload.model_dump(exclude_unset=True).items():
        if k == "roll_no" and v:
            setattr(user, k, v.strip().upper())
        else:
            setattr(user, k, v)
    db.commit()
    db.refresh(user)
    return serialize_user(user)


@router.delete("/api/admin/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_admin(
    user_id: int,
    admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    if user_id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot delete your own account")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.is_active = False
    db.commit()
