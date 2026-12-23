from pathlib import Path

from dotenv import load_dotenv
import os
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url

ROOT_DIR = Path(__file__).resolve().parents[2]
load_dotenv(ROOT_DIR / ".env")

database_url = os.getenv("DATABASE_URL")
if not database_url:
    raise RuntimeError("DATABASE_URL is missing from the project .env file")

url = make_url(database_url)

if url.drivername in ("postgres", "postgresql"):
    url = url.set(drivername="postgresql+psycopg")

engine = create_engine(url, pool_pre_ping=True)
