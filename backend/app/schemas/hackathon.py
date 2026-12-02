from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class ProblemStatementOut(BaseModel):
    id: int
    hackathon_id: int
    code: str
    title: str
    description: str
    track: str
    difficulty: str

    model_config = {"from_attributes": True}


class SubmissionCreate(BaseModel):
    team_id: int = Field(..., gt=0)
    problem_statement_id: Optional[int] = Field(default=None, gt=0)
    title: str = Field(..., min_length=3, max_length=220)
    description: str = Field(..., min_length=20)
    github_url: str = Field(..., min_length=8, max_length=500)
    presentation_url: Optional[str] = Field(default=None, max_length=500)
    demo_url: Optional[str] = Field(default=None, max_length=500)

    @field_validator("github_url")
    @classmethod
    def validate_github(cls, v: str) -> str:
        val = v.strip()
        if not (val.startswith("https://") or val.startswith("http://")):
            raise ValueError("GitHub repository link must be a valid HTTP/HTTPS URL")
        return val


class ScoreCreate(BaseModel):
    innovation_score: float = Field(..., ge=0, le=25)
    technical_score: float = Field(..., ge=0, le=25)
    impact_score: float = Field(..., ge=0, le=25)
    presentation_score: float = Field(..., ge=0, le=25)
    feedback: Optional[str] = Field(default=None, max_length=1000)


class ScoreOut(BaseModel):
    id: int
    submission_id: int
    judge_id: int
    judge_name: Optional[str] = None
    innovation_score: float
    technical_score: float
    impact_score: float
    presentation_score: float
    total_score: float
    feedback: Optional[str] = None
    scored_at: datetime

    model_config = {"from_attributes": True}


class SubmissionOut(BaseModel):
    id: int
    hackathon_id: int
    team_id: int
    team_name: Optional[str] = None
    problem_statement_id: Optional[int] = None
    problem_code: Optional[str] = None
    problem_title: Optional[str] = None
    title: str
    description: str
    github_url: str
    presentation_url: Optional[str] = None
    demo_url: Optional[str] = None
    average_score: Optional[float] = None
    scores_count: int = 0
    scores: List[ScoreOut] = Field(default_factory=list)
    submitted_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class LeaderboardEntryOut(BaseModel):
    rank: int
    team_id: int
    team_name: str
    submission_id: int
    project_title: str
    problem_code: Optional[str] = None
    track: Optional[str] = None
    github_url: str
    average_score: float
    judges_count: int
    innovation_avg: float
    technical_avg: float
    impact_avg: float
    presentation_avg: float


class HackathonDetailOut(BaseModel):
    id: int
    event_id: int
    event_name: str
    event_date: str
    venue_name: Optional[str] = None
    dept_name: Optional[str] = None
    min_team_size: int
    max_team_size: int
    submission_deadline: datetime
    rules: Optional[str] = None
    problem_statements: List[ProblemStatementOut] = Field(default_factory=list)
    submissions_count: int = 0
