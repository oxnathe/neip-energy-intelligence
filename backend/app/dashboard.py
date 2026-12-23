from fastapi import APIRouter, HTTPException
from sqlalchemy import text

from app.database import engine

router = APIRouter(prefix="/api", tags=["Dashboard"])


@router.get("/datasets")
def list_datasets():
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT id, name, provenance, created_at
            FROM datasets
            WHERE is_published = TRUE
            ORDER BY created_at DESC
        """)).mappings().all()

    return [dict(row) for row in rows]


@router.get("/datasets/{dataset_id}/indicators")
def get_indicators(dataset_id: int):
    with engine.connect() as conn:
        dataset = conn.execute(text("""
            SELECT id, name, provenance
            FROM datasets
            WHERE id = :id AND is_published = TRUE
        """), {"id": dataset_id}).mappings().first()

        if not dataset:
            raise HTTPException(status_code=404, detail="Dataset not found")

        rows = conn.execute(text("""
            SELECT
                s.id AS state_id,
                s.name AS state_name,
                i.reporting_year,
                i.electricity_access_pct,
                i.grid_reliability_pct,
                i.clean_cooking_pct,
                i.mini_grid_sites,
                i.solar_facility_projects,
                i.illustrative_tariff,
                i.population
            FROM state_indicators i
            JOIN states s ON s.id = i.state_id
            WHERE i.dataset_id = :id
            ORDER BY s.name, i.reporting_year
        """), {"id": dataset_id}).mappings().all()

    return {
        "dataset": dict(dataset),
        "indicators": [dict(row) for row in rows],
    }


@router.get("/datasets/{dataset_id}/map")
def get_map(dataset_id: int, year: int):
    with engine.connect() as conn:
        dataset = conn.execute(text("""
            SELECT id FROM datasets
            WHERE id = :id AND is_published = TRUE
        """), {"id": dataset_id}).scalar_one_or_none()

        if dataset is None:
            raise HTTPException(status_code=404, detail="Dataset not found")

        rows = conn.execute(text("""
            SELECT
                s.id,
                s.name,
                ST_AsGeoJSON(s.boundary)::json AS geometry,
                i.electricity_access_pct,
                i.grid_reliability_pct,
                i.clean_cooking_pct,
                i.mini_grid_sites,
                i.solar_facility_projects,
                i.illustrative_tariff,
                i.population
            FROM states s
            LEFT JOIN state_indicators i
                ON i.state_id = s.id
                AND i.dataset_id = :id
                AND i.reporting_year = :year
            WHERE s.boundary IS NOT NULL
            ORDER BY s.name
        """), {"id": dataset_id, "year": year}).mappings().all()

    features = []
    for row in rows:
        properties = dict(row)
        geometry = properties.pop("geometry")
        features.append({
            "type": "Feature",
            "geometry": geometry,
            "properties": properties,
        })

    return {"type": "FeatureCollection", "features": features}


@router.get("/datasets/{dataset_id}/projects")
def get_projects(dataset_id: int):
    with engine.connect() as conn:
        dataset = conn.execute(text("""
            SELECT id FROM datasets
            WHERE id = :id AND is_published = TRUE
        """), {"id": dataset_id}).scalar_one_or_none()

        if dataset is None:
            raise HTTPException(status_code=404, detail="Dataset not found")

        rows = conn.execute(text("""
            SELECT
                p.external_id,
                p.project_name,
                p.project_type,
                p.status,
                p.commissioning_year,
                s.name AS state_name,
                ST_AsGeoJSON(p.location)::json AS location
            FROM energy_projects p
            JOIN states s ON s.id = p.state_id
            WHERE p.dataset_id = :id
            ORDER BY p.project_name
        """), {"id": dataset_id}).mappings().all()

    return [dict(row) for row in rows]
