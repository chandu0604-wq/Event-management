from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, field_validator
from app.models.user import UserRole


class UserRegister(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)
    college_id: Optional[int] = None
    dept_id: Optional[int] = None
    roll_no: Optional[str] = Field(default=None, max_length=50)
    year: Optional[int] = Field(default=None, ge=1, le=5)

    @field_validator("roll_no")
    @classmethod
    def normalize_roll(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip().upper()
        return cleaned or None


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserCreateAdmin(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)
    role: UserRole
    college_id: Optional[int] = None
    dept_id: Optional[int] = None
    roll_no: Optional[str] = Field(default=None, max_length=50)
    year: Optional[int] = Field(default=None, ge=1, le=5)


class UserUpdateAdmin(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    role: Optional[UserRole] = None
    college_id: Optional[int] = None
    dept_id: Optional[int] = None
    roll_no: Optional[str] = Field(default=None, max_length=50)
    year: Optional[int] = Field(default=None, ge=1, le=5)
    is_active: Optional[bool] = None


class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    role: UserRole
    college_id: Optional[int] = None
    dept_id: Optional[int] = None
    college_name: Optional[str] = None
    dept_name: Optional[str] = None
    dept_code: Optional[str] = None
    roll_no: Optional[str] = None
    year: Optional[int] = None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
