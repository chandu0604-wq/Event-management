from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field
from app.models.registration import MemberInviteStatus, TeamInviteStatus


class TeamCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    event_id: int = Field(..., gt=0)


class TeamInviteRequest(BaseModel):
    identifier: str = Field(..., min_length=2, max_length=255, description="Student email or Roll No")


class TeamRespondRequest(BaseModel):
    accept: bool


class TeamMemberOut(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: str
    roll_no: Optional[str] = None
    dept_code: Optional[str] = None
    invite_status: MemberInviteStatus
    created_at: datetime
    responded_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class TeamOut(BaseModel):
    id: int
    name: str
    event_id: int
    event_name: Optional[str] = None
    leader_id: int
    leader_name: Optional[str] = None
    invite_status: TeamInviteStatus
    members: List[TeamMemberOut] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}
