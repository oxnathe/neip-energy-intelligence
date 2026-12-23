import os
import math
import secrets
from io import BytesIO
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from openpyxl import load_workbook
from sqlalchemy import text

from app.database import engine

router = APIRouter(prefix="/api/admin", tags=["Admin"])

MAX_BYTES = 5 * 1024 * 1024

REQUIRED = {
    "state_name",
    "reporting_year",
    "electricity_access_pct",
    "grid_reliability_pct",
    "clean_cooking_pct",
}

OPTIONAL = {
    "mini_grid_sites",
    "solar_facility_projects",
    "illustrative_tariff",
    "population",
}

PERCENTAGES = {
    "electricity_access_pct",
    "grid_reliability_pct",
    "clean_cooking_pct",
}

INTEGER_FIELDS = {
    "mini_grid_sites",
    "solar_facility_projects",
    "population",
}


def require_admin(
    x_admin_key: Annotated[str | None, Header()] = None,
):
    expected = os.getenv("NEIP_ADMIN_KEY", "")

    if not expected or not x_admin_key or not secrets.compare_digest(
        expected, x_admin_key
    ):
        raise HTTPException(status_code=401, detail="Admin access required")




@router.get("/datasets", dependencies=[Depends(require_admin)])
def list_admin_datasets():
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT
                d.id,
                d.name,
                d.provenance,
                d.is_published,
                d.created_at,
                COUNT(si.state_id) AS record_count,
                latest.status AS latest_import_status,
                latest.filename AS latest_import_filename,
                COALESCE(latest.validation_errors, '[]'::jsonb)
                    AS validation_errors
            FROM datasets d
            LEFT JOIN state_indicators si
                ON si.dataset_id = d.id
            LEFT JOIN LATERAL (
                SELECT
                    ir.status,
                    ir.filename,
                    ir.validation_errors
                FROM import_runs ir
                WHERE ir.dataset_id = d.id
                ORDER BY ir.created_at DESC, ir.id DESC
                LIMIT 1
            ) latest ON TRUE
            GROUP BY
                d.id,
                latest.status,
                latest.filename,
                latest.validation_errors
            ORDER BY d.created_at DESC, d.id DESC
        """)).mappings().all()

    return [dict(row) for row in rows]


@router.post("/datasets/upload", dependencies=[Depends(require_admin)])
async def upload_dataset(
    file: Annotated[UploadFile, File()],
    name: Annotated[str, Form(min_length=1, max_length=200)],
    provenance: Annotated[str, Form(min_length=1, max_length=1000)],
):
    filename = file.filename or "upload.xlsx"

    if not filename.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Upload an .xlsx workbook")

    raw = await file.read(MAX_BYTES + 1)

    if len(raw) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Workbook exceeds 5 MB")

    try:
        workbook = load_workbook(
            BytesIO(raw), read_only=True, data_only=True
        )
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid Excel workbook")

    errors = []
    records = []

    try:
        if "State_Indicators" not in workbook.sheetnames:
            errors.append("Missing State_Indicators sheet.")
        else:
            sheet = workbook["State_Indicators"]
            rows = sheet.iter_rows(values_only=True)
            header = next(rows, ())
            columns = [
                str(v).strip().lower() if v is not None else ""
                for v in header
            ]

            missing = REQUIRED - set(columns)

            if missing:
                errors.append("Missing columns: " + ", ".join(sorted(missing)))
            elif len([c for c in columns if c]) != len(set(c for c in columns if c)):
                errors.append("Duplicate column headers.")
            else:
                with engine.connect() as conn:
                    states = {
                        row.name.strip().casefold(): row.id
                        for row in conn.execute(text("SELECT id, name FROM states"))
                    }

                seen = set()

                for row_number, values in enumerate(rows, start=2):
                    if row_number > 10001:
                        errors.append("Maximum 10,000 data rows exceeded.")
                        break

                    if all(v is None for v in values):
                        continue

                    row = dict(zip(columns, values))

                    try:
                        state = str(row.get("state_name") or "").strip().casefold()

                        if state not in states:
                            raise ValueError("Unknown state name")

                        year = float(row.get("reporting_year"))

                        if not math.isfinite(year) or not year.is_integer() or not 1900 <= year <= 2100:
                            raise ValueError("Invalid reporting year")

                        key = (states[state], int(year))

                        if key in seen:
                            raise ValueError("Duplicate state and reporting year")

                        record = {
                            "state_id": key[0],
                            "reporting_year": key[1],
                        }

                        for field in PERCENTAGES | OPTIONAL:
                            value = row.get(field)

                            if value is None or value == "":
                                if field in REQUIRED:
                                    raise ValueError(f"{field} is required")
                                record[field] = None
                                continue

                            number = float(value)

                            if not math.isfinite(number) or number < 0:
                                raise ValueError(f"Invalid {field}")

                            if field in PERCENTAGES and number > 100:
                                raise ValueError(f"{field} must be 0–100")

                            if field in INTEGER_FIELDS:
                                if not number.is_integer():
                                    raise ValueError(f"{field} must be an integer")
                                record[field] = int(number)
                            else:
                                record[field] = number

                        seen.add(key)
                        records.append(record)

                    except (ValueError, TypeError, OverflowError) as exc:
                        errors.append(f"Row {row_number}: {exc}")

    finally:
        workbook.close()

    if not records and not errors:
        errors.append("No data records found.")

    with engine.begin() as conn:
        if errors:
            run_id = conn.execute(text("""
                INSERT INTO import_runs (filename, status, validation_errors)
                VALUES (:filename, 'invalid', CAST(:errors AS jsonb))
                RETURNING id
            """), {
                "filename": filename,
                "errors": __import__("json").dumps(errors),
            }).scalar_one()

            return {
                "status": "invalid",
                "import_run_id": run_id,
                "errors": errors,
            }

        dataset_id = conn.execute(text("""
            INSERT INTO datasets (name, provenance, is_published)
            VALUES (:name, :provenance, FALSE)
            RETURNING id
        """), {
            "name": name.strip(),
            "provenance": provenance.strip(),
        }).scalar_one()

        conn.execute(text("""
            INSERT INTO state_indicators (
                dataset_id, state_id, reporting_year,
                electricity_access_pct, grid_reliability_pct,
                clean_cooking_pct, mini_grid_sites,
                solar_facility_projects, illustrative_tariff, population
            ) VALUES (
                :dataset_id, :state_id, :reporting_year,
                :electricity_access_pct, :grid_reliability_pct,
                :clean_cooking_pct, :mini_grid_sites,
                :solar_facility_projects, :illustrative_tariff, :population
            )
        """), [{**record, "dataset_id": dataset_id} for record in records])

        run_id = conn.execute(text("""
            INSERT INTO import_runs (dataset_id, filename, status, validation_errors)
            VALUES (:id, :filename, 'validated', '[]'::jsonb)
            RETURNING id
        """), {"id": dataset_id, "filename": filename}).scalar_one()

    return {
        "status": "validated",
        "dataset_id": dataset_id,
        "import_run_id": run_id,
        "records": len(records),
        "published": False,
        "errors": [],
    }


@router.post("/datasets/{dataset_id}/publish", dependencies=[Depends(require_admin)])
def publish_dataset(dataset_id: int):
    with engine.begin() as conn:
        valid = conn.execute(text("""
            SELECT id FROM import_runs
            WHERE dataset_id = :id AND status = 'validated'
            LIMIT 1
        """), {"id": dataset_id}).scalar_one_or_none()

        if valid is None:
            raise HTTPException(status_code=404, detail="Validated dataset not found")

        conn.execute(text("""
            UPDATE datasets SET is_published = TRUE WHERE id = :id
        """), {"id": dataset_id})

    return {"dataset_id": dataset_id, "published": True}
