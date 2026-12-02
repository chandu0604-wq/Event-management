from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import get_settings
from app.core.database import Base, engine
from app.routers import (
    admin,
    analytics,
    auth,
    certificates,
    events,
    gallery,
    hackathons,
    notifications,
    teams,
)

settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    description="CAMPUSX — College Event & Hackathon Management Platform for Sapthagiri NPS University",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

static_dir = Path(__file__).resolve().parent.parent / "static"
static_dir.mkdir(parents=True, exist_ok=True)
app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

app.include_router(auth.router)
app.include_router(events.router)
app.include_router(admin.router)
app.include_router(teams.router)
app.include_router(hackathons.router)
app.include_router(gallery.router)
app.include_router(certificates.router)
app.include_router(notifications.router)
app.include_router(analytics.router)


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)


@app.get("/api/health")
def healthcheck():
    return {"status": "ok", "platform": "CAMPUSX", "university": "Sapthagiri NPS University"}
