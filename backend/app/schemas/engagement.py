from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field
from app.models.engagement import NotificationType


class GalleryCreate(BaseModel):
    media_url: str = Field(..., min_length=5, max_length=500)
    caption: Optional[str] = Field(default=None, max_length=300)
    event_id: int = Field(..., gt=0)
    dept_id: int = Field(..., gt=0)


class GalleryApprove(BaseModel):
    admin_approved: bool


class GalleryOut(BaseModel):
    id: int
    media_url: str
    caption: Optional[str] = None
    event_id: int
    event_name: Optional[str] = None
    dept_id: int
    dept_code: Optional[str] = None
    dept_name: Optional[str] = None
    uploaded_by_id: Optional[int] = None
    uploaded_by_name: Optional[str] = None
    admin_approved: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class CertificateIssueRequest(BaseModel):
    user_id: int = Field(..., gt=0)
    event_id: int = Field(..., gt=0)
    role_label: str = Field(default="Participant", min_length=2, max_length=80)


class CertificateOut(BaseModel):
    id: int
    certificate_uid: str
    user_id: int
    user_name: Optional[str] = None
    roll_no: Optional[str] = None
    event_id: int
    event_name: Optional[str] = None
    event_date: Optional[str] = None
    college_name: Optional[str] = None
    dept_name: Optional[str] = None
    role_label: str
    issued_at: datetime

    model_config = {"from_attributes": True}


class CertificateVerifyOut(BaseModel):
    valid: bool
    certificate_uid: str
    recipient_name: str
    roll_no: Optional[str] = None
    event_name: str
    event_date: str
    college_name: str
    dept_name: str
    role_label: str
    issued_at: datetime


class NotificationOut(BaseModel):
    id: int
    user_id: int
    title: str
    message: str
    type: NotificationType
    link: Optional[str] = None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}
