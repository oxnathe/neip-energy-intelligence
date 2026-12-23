from sqlalchemy import text
from app.database import engine

states = [
    "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi",
    "Bayelsa", "Benue", "Borno", "Cross River", "Delta",
    "Ebonyi", "Edo", "Ekiti", "Enugu", "Gombe",
    "Imo", "Jigawa", "Kaduna", "Kano", "Katsina",
    "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa",
    "Niger", "Ogun", "Ondo", "Osun", "Oyo",
    "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe",
    "Zamfara", "FCT"
]

dataset_name = "NEIP Synthetic Demo 2025"

with engine.begin() as conn:
    for state in states:
        conn.execute(text("""
            INSERT INTO states (name)
            VALUES (:name)
            ON CONFLICT (name) DO NOTHING
        """), {"name": state})

    dataset_id = conn.execute(text("""
        SELECT id FROM datasets WHERE name = :name
        ORDER BY id LIMIT 1
    """), {"name": dataset_name}).scalar_one_or_none()

    if dataset_id is None:
        dataset_id = conn.execute(text("""
            INSERT INTO datasets (name, provenance, is_published)
            VALUES (:name, :provenance, TRUE)
            RETURNING id
        """), {
            "name": dataset_name,
            "provenance": "Demo data — not official statistics"
        }).scalar_one()

    for index, state in enumerate(states):
        state_id = conn.execute(text("""
            SELECT id FROM states WHERE name = :name
        """), {"name": state}).scalar_one()

        conn.execute(text("""
            INSERT INTO state_indicators (
                dataset_id, state_id, reporting_year,
                electricity_access_pct, grid_reliability_pct,
                clean_cooking_pct, mini_grid_sites,
                solar_facility_projects, illustrative_tariff,
                population
            )
            VALUES (
                :dataset_id, :state_id, 2025,
                :access, :reliability, :cooking,
                :mini_grids, :solar, :tariff, :population
            )
            ON CONFLICT (dataset_id, state_id, reporting_year)
            DO NOTHING
        """), {
            "dataset_id": dataset_id,
            "state_id": state_id,
            "access": 35 + (index * 7) % 61,
            "reliability": 25 + (index * 11) % 61,
            "cooking": 15 + (index * 9) % 71,
            "mini_grids": 2 + (index * 3) % 24,
            "solar": 1 + (index * 5) % 16,
            "tariff": 50 + (index * 7) % 100,
            "population": 1500000 + index * 125000
        })

    count = conn.execute(text("""
        SELECT COUNT(*) FROM state_indicators
        WHERE dataset_id = :id AND reporting_year = 2025
    """), {"id": dataset_id}).scalar_one()

print(f"Demo dataset ID: {dataset_id}")
print(f"State indicator records: {count}")
print("Demo data — not official statistics")
