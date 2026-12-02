from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user, require_roles
from app.models.college import Department
from app.models.engagement import GalleryItem
from app.models.event import Event
from app.models.user import User, UserRole
from app.schemas.engagement import GalleryApprove, GalleryCreate, GalleryOut

router = APIRouter(prefix="/api/gallery", tags=["Event Gallery"])


def _serialize_gallery(item: GalleryItem) -> GalleryOut:
    return GalleryOut(
        id=item.id,
        media_url=item.media_url,
        caption=item.caption,
        event_id=item.event_id,
        event_name=item.event.name if item.event else None,
        dept_id=item.dept_id,
        dept_code=item.department.code if item.department else None,
        dept_name=item.department.name if item.department else None,
        uploaded_by_id=item.uploaded_by_id,
        uploaded_by_name=item.uploaded_by.full_name if item.uploaded_by else None,
        admin_approved=item.admin_approved,
        created_at=item.created_at,
    )


@router.get("", response_model=List[GalleryOut])
def list_gallery(
    event_id: Optional[int] = Query(default=None),
    dept_id: Optional[int] = Query(default=None),
    approved_only: bool = Query(default=True),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    q = db.query(GalleryItem).options(
        joinedload(GalleryItem.event),
        joinedload(GalleryItem.department),
        joinedload(GalleryItem.uploaded_by),
    )
    is_admin = current_user and current_user.role in (UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)
    if approved_only or not is_admin:
        if not is_admin and not approved_only and current_user:
            q = q.filter((GalleryItem.admin_approved == True) | (GalleryItem.uploaded_by_id == current_user.id))
        else:
            q = q.filter(GalleryItem.admin_approved == True)

    if event_id is not None:
        q = q.filter(GalleryItem.event_id == event_id)
    if dept_id is not None:
        q = q.filter(GalleryItem.dept_id == dept_id)

    items = q.order_by(GalleryItem.created_at.desc()).all()
    return [_serialize_gallery(i) for i in items]


@router.post("", response_model=GalleryOut, status_code=status.HTTP_201_CREATED)
def create_gallery_item(
    payload: GalleryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == payload.event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    dept = db.query(Department).filter(Department.id == payload.dept_id).first()
    if not dept:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found")

    auto_approve = current_user.role in (UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)
    item = GalleryItem(
        media_url=payload.media_url.strip(),
        caption=payload.caption.strip() if payload.caption else None,
        event_id=payload.event_id,
        dept_id=payload.dept_id,
        uploaded_by_id=current_user.id,
        admin_approved=auto_approve,
    )
    db.add(item)
    db.commit()

    loaded = (
        db.query(GalleryItem)
        .options(joinedload(GalleryItem.event), joinedload(GalleryItem.department), joinedload(GalleryItem.uploaded_by))
        .filter(GalleryItem.id == item.id)
        .first()
    )
    return _serialize_gallery(loaded)


@router.patch("/{item_id}/approve", response_model=GalleryOut)
def approve_gallery_item(
    item_id: int,
    payload: GalleryApprove,
    _admin: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)),
    db: Session = Depends(get_db),
):
    item = (
        db.query(GalleryItem)
        .options(joinedload(GalleryItem.event), joinedload(GalleryItem.department), joinedload(GalleryItem.uploaded_by))
        .filter(GalleryItem.id == item_id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gallery item not found")
    item.admin_approved = payload.admin_approved
    db.commit()
    db.refresh(item)
    return _serialize_gallery(item)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_gallery_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(GalleryItem).filter(GalleryItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gallery item not found")
    if (
        item.uploaded_by_id != current_user.id
        and current_user.role not in (UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN)
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not permitted to delete this media item")
    db.delete(item)
    db.commit()
