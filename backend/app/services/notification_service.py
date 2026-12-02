import asyncio
from typing import Iterable, Optional
from sqlalchemy.orm import Session

from app.core.ws_manager import ws_manager
from app.models.engagement import Notification, NotificationType


def _dispatch_ws(user_id: int, payload: dict) -> None:
    try:
        loop = asyncio.get_running_loop()
        loop.create_task(ws_manager.send_to_user(user_id, payload))
    except RuntimeError:
        pass


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notif_type: NotificationType = NotificationType.SYSTEM,
    link: Optional[str] = None,
    commit: bool = True,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        type=notif_type,
        link=link,
        is_read=False,
    )
    db.add(notif)
    if commit:
        db.commit()
        db.refresh(notif)
    else:
        db.flush()

    _dispatch_ws(
        user_id,
        {
            "event": "notification",
            "data": {
                "id": notif.id,
                "user_id": notif.user_id,
                "title": notif.title,
                "message": notif.message,
                "type": notif.type.value,
                "link": notif.link,
                "is_read": notif.is_read,
                "created_at": notif.created_at.isoformat() if notif.created_at else None,
            },
        },
    )
    return notif


def notify_many(
    db: Session,
    user_ids: Iterable[int],
    title: str,
    message: str,
    notif_type: NotificationType = NotificationType.SYSTEM,
    link: Optional[str] = None,
) -> None:
    unique_ids = set(user_ids)
    created: list[Notification] = []
    for uid in unique_ids:
        notif = Notification(
            user_id=uid,
            title=title,
            message=message,
            type=notif_type,
            link=link,
            is_read=False,
        )
        db.add(notif)
        created.append(notif)
    db.commit()
    for notif in created:
        db.refresh(notif)
        _dispatch_ws(
            notif.user_id,
            {
                "event": "notification",
                "data": {
                    "id": notif.id,
                    "user_id": notif.user_id,
                    "title": notif.title,
                    "message": notif.message,
                    "type": notif.type.value,
                    "link": notif.link,
                    "is_read": notif.is_read,
                    "created_at": notif.created_at.isoformat() if notif.created_at else None,
                },
            },
        )
