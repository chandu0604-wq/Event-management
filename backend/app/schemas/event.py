from datetime import date, datetime, time
from typing import List, Optional
from pydantic import BaseModel, Field, model_validator
from app.models.event import EventType
from app.models.registration import RegistrationStatus


class ProblemStatementIn(BaseModel):
    code: str = Field(..., min_length=2, max_length=32)
    title: str = Field(..., min_length=3, max_length=220)
    description: str = Field(..., min_length=10)
    track: str = Field(..., min_length=2, max_length=100)
    difficulty: str = Field(default="Intermediate", max_length=40)


class HackathonConfigIn(BaseModel):
    min_team_size: int = Field(default=2, ge=1, le=10)
    max_team_size: int = Field(default=4, ge=1, le=10)
    submission_deadline: datetime
    rules: Optional[str] = None
    problem_statements: List[ProblemStatementIn] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_team_sizes(self):
        if self.max_team_size < self.min_team_size:
            raise ValueError("max_team_size must be >= min_team_size")
        return self


class EventCreate(BaseModel):
    name: str = Field(..., min_length=3, max_length=220)
    description: str = Field(..., min_length=10)
    type: EventType
    event_date: date
    start_time: time
    end_time: time
    registration_deadline: datetime
    venue_id: int = Field(..., gt=0)
    capacity: int = Field(..., gt=0, le=50000)
    dept_id: int = Field(..., gt=0)
    college_id: int = Field(..., gt=0)
    banner_url: Optional[str] = Field(default=None, max_length=500)
    is_published: bool = True
    hackathon_config: Optional[HackathonConfigIn] = None

    @model_validator(mode="after")
    def validate_times(self):
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be after start_time")
        return self


class EventUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=3, max_length=220)
    description: Optional[str] = Field(default=None, min_length=10)
    type: Optional[EventType] = None
    event_date: Optional[date] = None
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    registration_deadline: Optional[datetime] = None
    venue_id: Optional[int] = Field(default=None, gt=0)
    capacity: Optional[int] = Field(default=None, gt=0, le=50000)
    dept_id: Optional[int] = Field(default=None, gt=0)
    banner_url: Optional[str] = Field(default=None, max_length=500)
    is_published: Optional[bool] = None


class EventOut(BaseModel):
    id: int
    name: str
    description: str
    type: EventType
    event_date: date
    start_time: time
    end_time: time
    registration_deadline: datetime
    venue_id: int
    venue_name: Optional[str] = None
    venue_location: Optional[str] = None
    capacity: int
    registered_count: int = 0
    spots_left: int = 0
    closing_soon: bool = False
    is_registered: bool = False
    dept_id: int
    dept_name: Optional[str] = None
    dept_code: Optional[str] = None
    college_id: int
    college_name: Optional[str] = None
    organizer_id: int
    organizer_name: Optional[str] = None
    banner_url: Optional[str] = None
    is_published: bool
    hackathon_id: Optional[int] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class RegistrationOut(BaseModel):
    id: int
    user_id: int
    user_name: Optional[str] = None
    user_email: Optional[str] = None
    roll_no: Optional[str] = None
    dept_code: Optional[str] = None
    event_id: int
    event_name: Optional[str] = None
    event_type: Optional[EventType] = None
    event_date: Optional[date] = None
    venue_name: Optional[str] = None
    team_id: Optional[int] = None
    team_name: Optional[str] = None
    status: RegistrationStatus
    registered_at: datetime
    attended_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
