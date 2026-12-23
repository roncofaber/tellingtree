#!/usr/bin/env bash
# Starts the API on an empty database. E2E_DATABASE_URL is wiped on every run.
set -euo pipefail

DATABASE_URL="${E2E_DATABASE_URL:-postgresql+psycopg://tellingtree:tellingtree_dev_password@localhost:5432/tellingtree_e2e}"
STORAGE_PATH="$(mktemp -d)"
ENVIRONMENT=test
export DATABASE_URL STORAGE_PATH ENVIRONMENT

cd "$(dirname "$0")/../.."

uv run python - <<'PY'
from sqlalchemy import create_engine, text

from app.config import settings

engine = create_engine(settings.database_url)
if "e2e" not in (engine.url.database or ""):
    raise SystemExit("E2E_DATABASE_URL is wiped by the tests: its name must contain 'e2e'")
with engine.begin() as connection:
    connection.execute(text("DROP SCHEMA public CASCADE"))
    connection.execute(text("CREATE SCHEMA public"))
PY

uv run alembic upgrade head
exec uv run uvicorn app.main:app --port "$PORT"
