from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="NEIP Energy Intelligence API",
    description="Nigeria Energy Intelligence Platform API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://neip-energy-intelligence-97d353qc2-uti-wilxs-projects.vercel.app",
        "https://neip-energy-intelligence.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "platform": "Nigeria Energy Intelligence Platform",
        "version": "1.0.0",
        "status": "online",
    }


@app.get("/api/health")
def health():
    return {"status": "healthy"}

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from app.database import engine


@app.get("/api/health/database")
def database_health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            postgis_version = connection.execute(
                text("SELECT PostGIS_Version()")
            ).scalar_one()

        return {
            "status": "healthy",
            "database": "connected",
            "postgis": postgis_version,
        }
    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed",
        )

from app.dashboard import router as dashboard_router

app.include_router(dashboard_router)

from app.admin import router as admin_router

app.include_router(admin_router)
