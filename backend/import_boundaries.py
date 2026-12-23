import json
from pathlib import Path

from sqlalchemy import text
from app.database import engine

geo_path = Path(__file__).resolve().parents[1] / "data" / "nga-adm1.geojson"

with geo_path.open(encoding="utf-8-sig") as file:
    geo = json.load(file)

features = geo["features"]

if len(features) != 37:
    raise ValueError(f"Expected 37 boundaries, found {len(features)}")

name_map = {
    "Abuja Federal Capital Territory": "FCT"
}

with engine.begin() as conn:
    existing_names = set(
        conn.execute(text("SELECT name FROM states")).scalars().all()
    )

    imported_names = [
        name_map.get(f["properties"]["shapeName"], f["properties"]["shapeName"])
        for f in features
    ]

    if len(set(imported_names)) != 37:
        raise ValueError("Duplicate boundary names found")

    missing = set(imported_names) - existing_names
    if missing:
        raise ValueError(f"Unmatched states: {sorted(missing)}")

    for feature, name in zip(features, imported_names):
        geometry = feature["geometry"]

        if geometry["type"] not in ("Polygon", "MultiPolygon"):
            raise ValueError(f"Unexpected geometry type for {name}")

        result = conn.execute(text("""
            UPDATE states
            SET boundary = ST_Multi(
                ST_SetSRID(ST_GeomFromGeoJSON(:geometry), 4326)
            )
            WHERE name = :name
        """), {
            "name": name,
            "geometry": json.dumps(geometry)
        })

        if result.rowcount != 1:
            raise ValueError(f"Could not update {name}")

        conn.execute(text("""
            UPDATE states
            SET reference_point = ST_PointOnSurface(boundary)
            WHERE name = :name
        """), {"name": name})

    count = conn.execute(text("""
        SELECT COUNT(*) FROM states
        WHERE boundary IS NOT NULL
    """)).scalar_one()

print(f"Boundaries imported: {count}")
print("Source: geoBoundaries gbOpen NGA ADM1")
print("License: CC BY 4.0")
