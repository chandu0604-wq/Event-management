from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Hackathon(Base):
    __tablename__ = "hackathons"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    min_team_size = Column(Integer, nullable=False, default=2)
    max_team_size = Column(Integer, nullable=False, default=4)
    submission_deadline = Column(DateTime(timezone=True), nullable=False)
    rules = Column(Text, nullable=True)

    event = relationship("Event", back_populates="hackathon")
    problem_statements = relationship(
        "ProblemStatement", back_populates="hackathon", cascade="all, delete-orphan", order_by="ProblemStatement.id"
    )
    submissions = relationship("HackathonSubmission", back_populates="hackathon", cascade="all, delete-orphan")


class ProblemStatement(Base):
    __tablename__ = "problem_statements"

    id = Column(Integer, primary_key=True, index=True)
    hackathon_id = Column(Integer, ForeignKey("hackathons.id", ondelete="CASCADE"), nullable=False, index=True)
    code = Column(String(32), nullable=False)
    title = Column(String(220), nullable=False)
    description = Column(Text, nullable=False)
    track = Column(String(100), nullable=False)
    difficulty = Column(String(40), nullable=False, default="Intermediate")

    hackathon = relationship("Hackathon", back_populates="problem_statements")
    submissions = relationship("HackathonSubmission", back_populates="problem_statement")


class HackathonSubmission(Base):
    __tablename__ = "hackathon_submissions"
    __table_args__ = (UniqueConstraint("hackathon_id", "team_id", name="uq_submission_hackathon_team"),)

    id = Column(Integer, primary_key=True, index=True)
    hackathon_id = Column(Integer, ForeignKey("hackathons.id", ondelete="CASCADE"), nullable=False, index=True)
    team_id = Column(Integer, ForeignKey("teams.id", ondelete="CASCADE"), nullable=False, index=True)
    problem_statement_id = Column(Integer, ForeignKey("problem_statements.id", ondelete="SET NULL"), nullable=True)

    title = Column(String(220), nullable=False)
    description = Column(Text, nullable=False)
    github_url = Column(String(500), nullable=False)
    presentation_url = Column(String(500), nullable=True)
    demo_url = Column(String(500), nullable=True)

    submitted_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    hackathon = relationship("Hackathon", back_populates="submissions")
    team = relationship("Team", back_populates="submissions")
    problem_statement = relationship("ProblemStatement", back_populates="submissions")
    scores = relationship("HackathonScore", back_populates="submission", cascade="all, delete-orphan")


class HackathonScore(Base):
    __tablename__ = "hackathon_scores"
    __table_args__ = (UniqueConstraint("submission_id", "judge_id", name="uq_score_submission_judge"),)

    id = Column(Integer, primary_key=True, index=True)
    submission_id = Column(Integer, ForeignKey("hackathon_submissions.id", ondelete="CASCADE"), nullable=False, index=True)
    judge_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    innovation_score = Column(Float, nullable=False)
    technical_score = Column(Float, nullable=False)
    impact_score = Column(Float, nullable=False)
    presentation_score = Column(Float, nullable=False)
    total_score = Column(Float, nullable=False)
    feedback = Column(Text, nullable=True)
    scored_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    submission = relationship("HackathonSubmission", back_populates="scores")
    judge = relationship("User", back_populates="scores_given")
