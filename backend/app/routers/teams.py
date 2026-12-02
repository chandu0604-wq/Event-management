from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.engagement import NotificationType
from app.models.event import Event
from app.models.registration import (
    MemberInviteStatus,
    Registration,
    RegistrationStatus,
    Team,
    TeamInviteStatus,
    TeamMember,
)
from app.models.user import User
from app.schemas.team import (
    TeamCreate,
    TeamInviteRequest,
    TeamMemberOut,
    TeamOut,
    TeamRespondRequest,
)
from app.services.notification_service import create_notification

router = APIRouter(prefix="/api/teams", tags=["Teams & Invitations"])


def _serialize_team(team: Team) -> TeamOut:
    members_out = [
        TeamMemberOut(
            id=m.id,
            user_id=m.user_id,
            full_name=m.user.full_name if m.user else "Unknown",
            email=m.user.email if m.user else "",
            roll_no=m.user.roll_no if m.user else None,
            dept_code=m.user.department.code if m.user and m.user.department else None,
            invite_status=m.invite_status,
            created_at=m.created_at,
            responded_at=m.responded_at,
        )
        for m in team.members
    ]
    return TeamOut(
        id=team.id,
        name=team.name,
        event_id=team.event_id,
        event_name=team.event.name if team.event else None,
        leader_id=team.leader_id,
        leader_name=team.leader.full_name if team.leader else None,
        invite_status=team.invite_status,
        members=members_out,
        created_at=team.created_at,
    )


def _load_team(db: Session, team_id: int) -> Team | None:
    return (
        db.query(Team)
        .options(
            joinedload(Team.event),
            joinedload(Team.leader),
            joinedload(Team.members).joinedload(TeamMember.user).joinedload(User.department),
        )
        .filter(Team.id == team_id)
        .first()
    )


@router.get("/my")
def get_my_teams_and_invites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    memberships = (
        db.query(TeamMember)
        .filter(TeamMember.user_id == current_user.id)
        .all()
    )
    team_ids = {m.team_id for m in memberships}
    led_teams = db.query(Team.id).filter(Team.leader_id == current_user.id).all()
    team_ids.update(t.id for t in led_teams)

    if not team_ids:
        return {"teams": [], "pending_invites": []}

    teams = (
        db.query(Team)
        .options(
            joinedload(Team.event),
            joinedload(Team.leader),
            joinedload(Team.members).joinedload(TeamMember.user).joinedload(User.department),
        )
        .filter(Team.id.in_(team_ids))
        .order_by(Team.created_at.desc())
        .all()
    )

    active_teams = []
    pending_invites = []
    for t in teams:
        serialized = _serialize_team(t)
        my_member = next((m for m in t.members if m.user_id == current_user.id), None)
        if my_member and my_member.invite_status == MemberInviteStatus.PENDING:
            pending_invites.append(serialized)
        elif (my_member and my_member.invite_status == MemberInviteStatus.ACCEPTED) or t.leader_id == current_user.id:
            active_teams.append(serialized)

    return {"teams": active_teams, "pending_invites": pending_invites}


@router.get("/event/{event_id}", response_model=List[TeamOut])
def get_event_teams(
    event_id: int,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    teams = (
        db.query(Team)
        .options(
            joinedload(Team.event),
            joinedload(Team.leader),
            joinedload(Team.members).joinedload(TeamMember.user).joinedload(User.department),
        )
        .filter(Team.event_id == event_id)
        .order_by(Team.created_at.desc())
        .all()
    )
    return [_serialize_team(t) for t in teams]


@router.post("", response_model=TeamOut, status_code=status.HTTP_201_CREATED)
def create_team(
    payload: TeamCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event = db.query(Event).filter(Event.id == payload.event_id, Event.is_published == True).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    dup_name = (
        db.query(Team)
        .filter(Team.event_id == payload.event_id, Team.name == payload.name.strip())
        .first()
    )
    if dup_name:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Team name already taken for this event")

    existing_membership = (
        db.query(TeamMember)
        .join(Team, Team.id == TeamMember.team_id)
        .filter(
            Team.event_id == payload.event_id,
            TeamMember.user_id == current_user.id,
            TeamMember.invite_status == MemberInviteStatus.ACCEPTED,
        )
        .first()
    )
    if existing_membership:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are already an accepted member of a team for this event",
        )

    team = Team(
        name=payload.name.strip(),
        event_id=payload.event_id,
        leader_id=current_user.id,
        invite_status=TeamInviteStatus.OPEN,
    )
    db.add(team)
    db.flush()

    db.add(
        TeamMember(
            team_id=team.id,
            user_id=current_user.id,
            invite_status=MemberInviteStatus.ACCEPTED,
            invited_by_id=current_user.id,
            responded_at=datetime.now(timezone.utc),
        )
    )

    reg = (
        db.query(Registration)
        .filter(Registration.user_id == current_user.id, Registration.event_id == payload.event_id)
        .first()
    )
    if reg:
        reg.team_id = team.id
        if reg.status == RegistrationStatus.CANCELLED:
            reg.status = RegistrationStatus.REGISTERED
    else:
        db.add(
            Registration(
                user_id=current_user.id,
                event_id=payload.event_id,
                team_id=team.id,
                status=RegistrationStatus.REGISTERED,
            )
        )

    db.commit()
    loaded = _load_team(db, team.id)
    return _serialize_team(loaded)


@router.post("/{team_id}/invite", response_model=TeamOut)
def invite_member(
    team_id: int,
    payload: TeamInviteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    team = _load_team(db, team_id)
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found")
    if team.leader_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the team leader can send invites")
    if team.invite_status != TeamInviteStatus.OPEN:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Team invites are currently locked")

    ident = payload.identifier.strip()
    target = (
        db.query(User)
        .filter(or_(User.email == ident.lower(), User.roll_no == ident.upper()), User.is_active == True)
        .first()
    )
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active user found with that email or Roll No")
    if target.id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot invite yourself")

    hackathon = team.event.hackathon if team.event else None
    max_size = hackathon.max_team_size if hackathon else 5
    current_active = sum(1 for m in team.members if m.invite_status in (MemberInviteStatus.ACCEPTED, MemberInviteStatus.PENDING))
    if current_active >= max_size:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Team has reached the maximum capacity of {max_size} members/pending invites",
        )

    existing_member = next((m for m in team.members if m.user_id == target.id), None)
    if existing_member:
        if existing_member.invite_status == MemberInviteStatus.DECLINED:
            existing_member.invite_status = MemberInviteStatus.PENDING
            existing_member.responded_at = None
            existing_member.invited_by_id = current_user.id
        else:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User is already invited or in this team")
    else:
        db.add(
            TeamMember(
                team_id=team.id,
                user_id=target.id,
                invite_status=MemberInviteStatus.PENDING,
                invited_by_id=current_user.id,
            )
        )

    db.commit()

    create_notification(
        db=db,
        user_id=target.id,
        title=f"Team Invitation: {team.name}",
        message=f"{current_user.full_name} invited you to join team '{team.name}' for {team.event.name}.",
        notif_type=NotificationType.TEAM_INVITE,
        link="/dashboard/teams",
    )

    loaded = _load_team(db, team.id)
    return _serialize_team(loaded)


@router.post("/{team_id}/respond", response_model=TeamOut)
def respond_to_invite(
    team_id: int,
    payload: TeamRespondRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    team = _load_team(db, team_id)
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found")

    member = next((m for m in team.members if m.user_id == current_user.id), None)
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found")
    if member.invite_status != MemberInviteStatus.PENDING:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invitation already responded to")

    if payload.accept:
        other_accepted = (
            db.query(TeamMember)
            .join(Team, Team.id == TeamMember.team_id)
            .filter(
                Team.event_id == team.event_id,
                Team.id != team.id,
                TeamMember.user_id == current_user.id,
                TeamMember.invite_status == MemberInviteStatus.ACCEPTED,
            )
            .first()
        )
        if other_accepted:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You have already joined another team for this event",
            )
        member.invite_status = MemberInviteStatus.ACCEPTED
        member.responded_at = datetime.now(timezone.utc)

        reg = (
            db.query(Registration)
            .filter(Registration.user_id == current_user.id, Registration.event_id == team.event_id)
            .first()
        )
        if reg:
            reg.team_id = team.id
            if reg.status == RegistrationStatus.CANCELLED:
                reg.status = RegistrationStatus.REGISTERED
        else:
            db.add(
                Registration(
                    user_id=current_user.id,
                    event_id=team.event_id,
                    team_id=team.id,
                    status=RegistrationStatus.REGISTERED,
                )
            )
    else:
        member.invite_status = MemberInviteStatus.DECLINED
        member.responded_at = datetime.now(timezone.utc)

    db.commit()

    decision = "accepted" if payload.accept else "declined"
    create_notification(
        db=db,
        user_id=team.leader_id,
        title=f"Invite {decision.title()}: {team.name}",
        message=f"{current_user.full_name} {decision} your invitation to join '{team.name}'.",
        notif_type=NotificationType.TEAM_INVITE,
        link="/dashboard/teams",
    )

    loaded = _load_team(db, team.id)
    return _serialize_team(loaded)
