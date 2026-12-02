import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.engagement import Certificate, NotificationType
from app.models.event import Event
from app.models.registration import Registration, RegistrationStatus
from app.models.user import User, UserRole
from app.schemas.engagement import CertificateIssueRequest, CertificateOut, CertificateVerifyOut
from app.services.certificate_service import generate_certificate_pdf
from app.services.notification_service import create_notification

router = APIRouter(prefix="/api/certificates", tags=["Certificates & QR Verification"])


def _generate_uid() -> str:
    return f"CAMPUSX-SNPSU-{uuid.uuid4().hex[:8].upper()}"


def _serialize_certificate(cert: Certificate) -> CertificateOut:
    ev = cert.event
    u = cert.user
    return CertificateOut(
        id=cert.id,
        certificate_uid=cert.certificate_uid,
        user_id=cert.user_id,
        user_name=u.full_name if u else None,
        roll_no=u.roll_no if u else None,
        event_id=cert.event_id,
        event_name=ev.name if ev else None,
        event_date=ev.event_date.isoformat() if ev else None,
        college_name=ev.college.name if ev and ev.college else "Sapthagiri NPS University",
        dept_name=ev.department.name if ev and ev.department else None,
        role_label=cert.role_label,
        issued_at=cert.issued_at,
    )


def _load_cert_query(db: Session):
    return db.query(Certificate).options(
        joinedload(Certificate.user),
        joinedload(Certificate.event).joinedload(Event.college),
        joinedload(Certificate.event).joinedload(Event.department),
    )


@router.get("/my", response_model=List[CertificateOut])
def get_my_certificates(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    certs = (
        _load_cert_query(db)
        .filter(Certificate.user_id == current_user.id)
        .order_by(Certificate.issued_at.desc())
        .all()
    )
    return [_serialize_certificate(c) for c in certs]


@router.get("/event/{event_id}", response_model=List[CertificateOut])
def get_event_certificates(
    event_id: int,
    _staff: User = Depends(
        require_roles(UserRole.ORGANIZER, UserRole.TEACHER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    certs = (
        _load_cert_query(db)
        .filter(Certificate.event_id == event_id)
        .order_by(Certificate.issued_at.desc())
        .all()
    )
    return [_serialize_certificate(c) for c in certs]


@router.post("/issue", response_model=CertificateOut, status_code=status.HTTP_201_CREATED)
def issue_certificate(
    payload: CertificateIssueRequest,
    _staff: User = Depends(
        require_roles(UserRole.ORGANIZER, UserRole.TEACHER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == payload.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    event = db.query(Event).filter(Event.id == payload.event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    existing = (
        _load_cert_query(db)
        .filter(Certificate.user_id == payload.user_id, Certificate.event_id == payload.event_id)
        .first()
    )
    if existing:
        existing.role_label = payload.role_label
        db.commit()
        db.refresh(existing)
        return _serialize_certificate(existing)

    cert = Certificate(
        certificate_uid=_generate_uid(),
        user_id=payload.user_id,
        event_id=payload.event_id,
        role_label=payload.role_label,
    )
    db.add(cert)
    db.commit()

    create_notification(
        db=db,
        user_id=user.id,
        title=f"Certificate Issued: {event.name}",
        message=f"Your verified certificate ({cert.certificate_uid}) for {event.name} is ready to download.",
        notif_type=NotificationType.CERTIFICATE,
        link="/dashboard/certificates",
    )

    loaded = _load_cert_query(db).filter(Certificate.id == cert.id).first()
    return _serialize_certificate(loaded)


@router.post("/event/{event_id}/issue-all")
def issue_all_event_certificates(
    event_id: int,
    _staff: User = Depends(
        require_roles(UserRole.ORGANIZER, UserRole.TEACHER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    regs = (
        db.query(Registration)
        .filter(Registration.event_id == event_id, Registration.status != RegistrationStatus.CANCELLED)
        .all()
    )
    issued_count = 0
    for reg in regs:
        exists = (
            db.query(Certificate)
            .filter(Certificate.user_id == reg.user_id, Certificate.event_id == event_id)
            .first()
        )
        if not exists:
            cert = Certificate(
                certificate_uid=_generate_uid(),
                user_id=reg.user_id,
                event_id=event_id,
                role_label="Participant",
            )
            db.add(cert)
            issued_count += 1
    db.commit()
    return {"issued_count": issued_count, "event_id": event_id}


@router.get("/{certificate_id}/download")
def download_certificate_pdf(
    certificate_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cert = _load_cert_query(db).filter(Certificate.id == certificate_id).first()
    if not cert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found")

    if cert.user_id != current_user.id and current_user.role not in (
        UserRole.ORGANIZER,
        UserRole.TEACHER,
        UserRole.COLLEGE_ADMIN,
        UserRole.SUPER_ADMIN,
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not permitted to download this certificate")

    ev = cert.event
    u = cert.user
    pdf_bytes = generate_certificate_pdf(
        certificate_uid=cert.certificate_uid,
        recipient_name=u.full_name if u else "Participant",
        roll_no=u.roll_no if u else None,
        event_name=ev.name if ev else "University Event",
        event_date=ev.event_date.strftime("%B %d, %Y") if ev else "",
        college_name=ev.college.name if ev and ev.college else "Sapthagiri NPS University",
        dept_name=ev.department.name if ev and ev.department else "Engineering & Innovation",
        role_label=cert.role_label,
        issued_at_str=cert.issued_at.strftime("%B %d, %Y"),
    )

    headers = {"Content-Disposition": f'attachment; filename="{cert.certificate_uid}.pdf"'}
    return Response(content=pdf_bytes, media_type="application/pdf", headers=headers)


@router.get("/verify/{certificate_uid}", response_model=CertificateVerifyOut)
def verify_certificate(certificate_uid: str, db: Session = Depends(get_db)):
    cert = _load_cert_query(db).filter(Certificate.certificate_uid == certificate_uid.strip().upper()).first()
    if not cert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate ID not found or invalid")

    ev = cert.event
    u = cert.user
    return CertificateVerifyOut(
        valid=True,
        certificate_uid=cert.certificate_uid,
        recipient_name=u.full_name if u else "Unknown",
        roll_no=u.roll_no if u else None,
        event_name=ev.name if ev else "",
        event_date=ev.event_date.isoformat() if ev else "",
        college_name=ev.college.name if ev and ev.college else "Sapthagiri NPS University",
        dept_name=ev.department.name if ev and ev.department else "General",
        role_label=cert.role_label,
        issued_at=cert.issued_at,
    )
