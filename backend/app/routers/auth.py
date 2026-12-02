from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.models.college import College, Department
from app.models.user import User, UserRole
from app.routers.helpers import serialize_user
from app.schemas.auth import TokenResponse, UserLogin, UserOut, UserRegister

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    if payload.roll_no:
        roll_exists = db.query(User).filter(User.roll_no == payload.roll_no).first()
        if roll_exists:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Roll No / USN is already registered")

    college_id = payload.college_id
    if college_id is None:
        default_college = db.query(College).order_by(College.id.asc()).first()
        college_id = default_college.id if default_college else None

    if payload.dept_id is not None:
        dept = db.query(Department).filter(Department.id == payload.dept_id).first()
        if not dept:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found")
        college_id = dept.college_id

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=UserRole.STUDENT,
        college_id=college_id,
        dept_id=payload.dept_id,
        roll_no=payload.roll_no,
        year=payload.year,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    user_loaded = (
        db.query(User)
        .options(joinedload(User.college), joinedload(User.department))
        .filter(User.id == user.id)
        .first()
    )
    token = create_access_token(user.id, user.role.value)
    return TokenResponse(access_token=token, user=serialize_user(user_loaded))


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .options(joinedload(User.college), joinedload(User.department))
        .filter(User.email == payload.email.lower())
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated")

    token = create_access_token(user.id, user.role.value)
    return TokenResponse(access_token=token, user=serialize_user(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .options(joinedload(User.college), joinedload(User.department))
        .filter(User.id == current_user.id)
        .first()
    )
    return serialize_user(user)
