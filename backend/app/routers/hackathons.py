from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.engagement import NotificationType
from app.models.event import Event
from app.models.hackathon import Hackathon, HackathonScore, HackathonSubmission, ProblemStatement
from app.models.registration import MemberInviteStatus, Team, TeamMember
from app.models.user import User, UserRole
from app.schemas.hackathon import (
    HackathonDetailOut,
    LeaderboardEntryOut,
    ProblemStatementOut,
    ScoreCreate,
    ScoreOut,
    SubmissionCreate,
    SubmissionOut,
)
from app.services.notification_service import notify_many

router = APIRouter(prefix="/api/hackathons", tags=["Hackathons & Judging"])


def _serialize_submission(sub: HackathonSubmission) -> SubmissionOut:
    scores_out = [
        ScoreOut(
            id=s.id,
            submission_id=s.submission_id,
            judge_id=s.judge_id,
            judge_name=s.judge.full_name if s.judge else None,
            innovation_score=s.innovation_score,
            technical_score=s.technical_score,
            impact_score=s.impact_score,
            presentation_score=s.presentation_score,
            total_score=s.total_score,
            feedback=s.feedback,
            scored_at=s.scored_at,
        )
        for s in sub.scores
    ]
    avg_score = round(sum(s.total_score for s in sub.scores) / len(sub.scores), 2) if sub.scores else None
    return SubmissionOut(
        id=sub.id,
        hackathon_id=sub.hackathon_id,
        team_id=sub.team_id,
        team_name=sub.team.name if sub.team else None,
        problem_statement_id=sub.problem_statement_id,
        problem_code=sub.problem_statement.code if sub.problem_statement else None,
        problem_title=sub.problem_statement.title if sub.problem_statement else None,
        title=sub.title,
        description=sub.description,
        github_url=sub.github_url,
        presentation_url=sub.presentation_url,
        demo_url=sub.demo_url,
        average_score=avg_score,
        scores_count=len(scores_out),
        scores=scores_out,
        submitted_at=sub.submitted_at,
        updated_at=sub.updated_at,
    )


@router.get("", response_model=List[HackathonDetailOut])
def list_hackathons(db: Session = Depends(get_db)):
    hackathons = (
        db.query(Hackathon)
        .options(
            joinedload(Hackathon.event).joinedload(Event.venue),
            joinedload(Hackathon.event).joinedload(Event.department),
            joinedload(Hackathon.problem_statements),
            joinedload(Hackathon.submissions),
        )
        .all()
    )
    results = []
    for h in hackathons:
        ev = h.event
        results.append(
            HackathonDetailOut(
                id=h.id,
                event_id=h.event_id,
                event_name=ev.name if ev else "",
                event_date=ev.event_date.isoformat() if ev else "",
                venue_name=ev.venue.name if ev and ev.venue else None,
                dept_name=ev.department.name if ev and ev.department else None,
                min_team_size=h.min_team_size,
                max_team_size=h.max_team_size,
                submission_deadline=h.submission_deadline,
                rules=h.rules,
                problem_statements=[ProblemStatementOut.model_validate(ps) for ps in h.problem_statements],
                submissions_count=len(h.submissions),
            )
        )
    return results


@router.get("/{hackathon_id}", response_model=HackathonDetailOut)
def get_hackathon(hackathon_id: int, db: Session = Depends(get_db)):
    h = (
        db.query(Hackathon)
        .options(
            joinedload(Hackathon.event).joinedload(Event.venue),
            joinedload(Hackathon.event).joinedload(Event.department),
            joinedload(Hackathon.problem_statements),
            joinedload(Hackathon.submissions),
        )
        .filter(Hackathon.id == hackathon_id)
        .first()
    )
    if not h:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hackathon not found")
    ev = h.event
    return HackathonDetailOut(
        id=h.id,
        event_id=h.event_id,
        event_name=ev.name if ev else "",
        event_date=ev.event_date.isoformat() if ev else "",
        venue_name=ev.venue.name if ev and ev.venue else None,
        dept_name=ev.department.name if ev and ev.department else None,
        min_team_size=h.min_team_size,
        max_team_size=h.max_team_size,
        submission_deadline=h.submission_deadline,
        rules=h.rules,
        problem_statements=[ProblemStatementOut.model_validate(ps) for ps in h.problem_statements],
        submissions_count=len(h.submissions),
    )


@router.get("/{hackathon_id}/submissions", response_model=List[SubmissionOut])
def list_submissions(hackathon_id: int, db: Session = Depends(get_db)):
    subs = (
        db.query(HackathonSubmission)
        .options(
            joinedload(HackathonSubmission.team),
            joinedload(HackathonSubmission.problem_statement),
            joinedload(HackathonSubmission.scores).joinedload(HackathonScore.judge),
        )
        .filter(HackathonSubmission.hackathon_id == hackathon_id)
        .order_by(HackathonSubmission.submitted_at.desc())
        .all()
    )
    return [_serialize_submission(s) for s in subs]


@router.post("/{hackathon_id}/submissions", response_model=SubmissionOut, status_code=status.HTTP_201_CREATED)
def submit_project(
    hackathon_id: int,
    payload: SubmissionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    hackathon = db.query(Hackathon).filter(Hackathon.id == hackathon_id).first()
    if not hackathon:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hackathon not found")

    team = (
        db.query(Team)
        .options(joinedload(Team.members))
        .filter(Team.id == payload.team_id, Team.event_id == hackathon.event_id)
        .first()
    )
    if not team:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team not found for this hackathon")

    accepted_ids = {
        m.user_id for m in team.members if m.invite_status == MemberInviteStatus.ACCEPTED
    }
    accepted_ids.add(team.leader_id)

    if current_user.id not in accepted_ids and current_user.role not in (UserRole.SUPER_ADMIN, UserRole.COLLEGE_ADMIN):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only accepted team members can submit")

    if len(accepted_ids) < hackathon.min_team_size:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Team must have at least {hackathon.min_team_size} accepted members before submitting",
        )

    if payload.problem_statement_id is not None:
        ps = (
            db.query(ProblemStatement)
            .filter(ProblemStatement.id == payload.problem_statement_id, ProblemStatement.hackathon_id == hackathon_id)
            .first()
        )
        if not ps:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem statement not found")

    existing = (
        db.query(HackathonSubmission)
        .filter(HackathonSubmission.hackathon_id == hackathon_id, HackathonSubmission.team_id == team.id)
        .first()
    )
    now = datetime.now(timezone.utc)
    if existing:
        existing.problem_statement_id = payload.problem_statement_id
        existing.title = payload.title.strip()
        existing.description = payload.description.strip()
        existing.github_url = payload.github_url.strip()
        existing.presentation_url = payload.presentation_url.strip() if payload.presentation_url else None
        existing.demo_url = payload.demo_url.strip() if payload.demo_url else None
        existing.updated_at = now
        sub = existing
    else:
        sub = HackathonSubmission(
            hackathon_id=hackathon_id,
            team_id=team.id,
            problem_statement_id=payload.problem_statement_id,
            title=payload.title.strip(),
            description=payload.description.strip(),
            github_url=payload.github_url.strip(),
            presentation_url=payload.presentation_url.strip() if payload.presentation_url else None,
            demo_url=payload.demo_url.strip() if payload.demo_url else None,
        )
        db.add(sub)

    db.commit()

    loaded = (
        db.query(HackathonSubmission)
        .options(
            joinedload(HackathonSubmission.team),
            joinedload(HackathonSubmission.problem_statement),
            joinedload(HackathonSubmission.scores).joinedload(HackathonScore.judge),
        )
        .filter(HackathonSubmission.id == sub.id)
        .first()
    )
    return _serialize_submission(loaded)


@router.post("/submissions/{submission_id}/score", response_model=ScoreOut)
def score_submission(
    submission_id: int,
    payload: ScoreCreate,
    judge: User = Depends(
        require_roles(UserRole.TEACHER, UserRole.ORGANIZER, UserRole.COLLEGE_ADMIN, UserRole.SUPER_ADMIN)
    ),
    db: Session = Depends(get_db),
):
    sub = (
        db.query(HackathonSubmission)
        .options(joinedload(HackathonSubmission.team).joinedload(Team.members))
        .filter(HackathonSubmission.id == submission_id)
        .first()
    )
    if not sub:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found")

    total = round(
        payload.innovation_score
        + payload.technical_score
        + payload.impact_score
        + payload.presentation_score,
        2,
    )

    existing = (
        db.query(HackathonScore)
        .filter(HackathonScore.submission_id == submission_id, HackathonScore.judge_id == judge.id)
        .first()
    )
    now = datetime.now(timezone.utc)
    if existing:
        existing.innovation_score = payload.innovation_score
        existing.technical_score = payload.technical_score
        existing.impact_score = payload.impact_score
        existing.presentation_score = payload.presentation_score
        existing.total_score = total
        existing.feedback = payload.feedback
        existing.scored_at = now
        score = existing
    else:
        score = HackathonScore(
            submission_id=submission_id,
            judge_id=judge.id,
            innovation_score=payload.innovation_score,
            technical_score=payload.technical_score,
            impact_score=payload.impact_score,
            presentation_score=payload.presentation_score,
            total_score=total,
            feedback=payload.feedback,
        )
        db.add(score)

    db.commit()
    db.refresh(score)

    if sub.team:
        member_ids = {
            m.user_id for m in sub.team.members if m.invite_status == MemberInviteStatus.ACCEPTED
        }
        member_ids.add(sub.team.leader_id)
        notify_many(
            db=db,
            user_ids=member_ids,
            title=f"Project Evaluated: {sub.title}",
            message=f"Judge {judge.full_name} scored '{sub.title}' ({total}/100). Check the live leaderboard!",
            notif_type=NotificationType.SUBMISSION,
            link=f"/hackathons/{sub.hackathon_id}",
        )

    return ScoreOut(
        id=score.id,
        submission_id=score.submission_id,
        judge_id=score.judge_id,
        judge_name=judge.full_name,
        innovation_score=score.innovation_score,
        technical_score=score.technical_score,
        impact_score=score.impact_score,
        presentation_score=score.presentation_score,
        total_score=score.total_score,
        feedback=score.feedback,
        scored_at=score.scored_at,
    )


@router.get("/{hackathon_id}/leaderboard", response_model=List[LeaderboardEntryOut])
def get_leaderboard(hackathon_id: int, db: Session = Depends(get_db)):
    hackathon = db.query(Hackathon).filter(Hackathon.id == hackathon_id).first()
    if not hackathon:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hackathon not found")

    subs = (
        db.query(HackathonSubmission)
        .options(
            joinedload(HackathonSubmission.team),
            joinedload(HackathonSubmission.problem_statement),
            joinedload(HackathonSubmission.scores),
        )
        .filter(HackathonSubmission.hackathon_id == hackathon_id)
        .all()
    )

    entries = []
    for s in subs:
        n = len(s.scores)
        if n > 0:
            avg_total = round(sum(x.total_score for x in s.scores) / n, 2)
            innov = round(sum(x.innovation_score for x in s.scores) / n, 2)
            tech = round(sum(x.technical_score for x in s.scores) / n, 2)
            imp = round(sum(x.impact_score for x in s.scores) / n, 2)
            pres = round(sum(x.presentation_score for x in s.scores) / n, 2)
        else:
            avg_total = innov = tech = imp = pres = 0.0

        entries.append(
            {
                "team_id": s.team_id,
                "team_name": s.team.name if s.team else f"Team #{s.team_id}",
                "submission_id": s.id,
                "project_title": s.title,
                "problem_code": s.problem_statement.code if s.problem_statement else None,
                "track": s.problem_statement.track if s.problem_statement else None,
                "github_url": s.github_url,
                "average_score": avg_total,
                "judges_count": n,
                "innovation_avg": innov,
                "technical_avg": tech,
                "impact_avg": imp,
                "presentation_avg": pres,
            }
        )

    entries.sort(key=lambda e: (-e["average_score"], -e["judges_count"], e["submission_id"]))
    return [
        LeaderboardEntryOut(rank=idx + 1, **entry)
        for idx, entry in enumerate(entries)
    ]
