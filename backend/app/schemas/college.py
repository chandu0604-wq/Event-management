from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class CollegeBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    code: str = Field(..., min_length=2, max_length=32)
    location: str = Field(..., min_length=2, max_length=255)


class CollegeCreate(CollegeBase):
    pass


class CollegeUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    code: Optional[str] = Field(default=None, min_length=2, max_length=32)
    location: Optional[str] = Field(default=None, min_length=2, max_length=255)


class CollegeOut(CollegeBase):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}


class DepartmentBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=180)
    code: str = Field(..., min_length=2, max_length=32)
    college_id: int = Field(..., gt=0)


class DepartmentCreate(DepartmentBase):
    pass


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=180)
    code: Optional[str] = Field(default=None, min_length=2, max_length=32)
    college_id: Optional[int] = Field(default=None, gt=0)


class DepartmentOut(DepartmentBase):
    id: int
    college_name: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class VenueBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    capacity: int = Field(..., gt=0, le=50000)
    location: str = Field(..., min_length=2, max_length=255)
    amenities: Optional[str] = Field(default=None, max_length=500)
    college_id: int = Field(..., gt=0)
    is_active: bool = True


class VenueCreate(VenueBase):
    pass


class VenueUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    capacity: Optional[int] = Field(default=None, gt=0, le=50000)
    location: Optional[str] = Field(default=None, min_length=2, max_length=255)
    amenities: Optional[str] = Field(default=None, max_length=500)
    college_id: Optional[int] = Field(default=None, gt=0)
    is_active: Optional[bool] = None


class VenueOut(VenueBase):
    id: int
    college_name: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
