CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE states (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    reference_point geometry(Point, 4326),
    boundary geometry(MultiPolygon, 4326)
);

CREATE INDEX states_boundary_gix
ON states USING GIST (boundary);

CREATE TABLE datasets (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    provenance TEXT NOT NULL DEFAULT 'Demo data — not official statistics',
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE state_indicators (
    id SERIAL PRIMARY KEY,
    dataset_id INTEGER NOT NULL REFERENCES datasets(id),
    state_id INTEGER NOT NULL REFERENCES states(id),
    reporting_year INTEGER NOT NULL,
    electricity_access_pct NUMERIC CHECK (electricity_access_pct BETWEEN 0 AND 100),
    grid_reliability_pct NUMERIC CHECK (grid_reliability_pct BETWEEN 0 AND 100),
    clean_cooking_pct NUMERIC CHECK (clean_cooking_pct BETWEEN 0 AND 100),
    mini_grid_sites INTEGER CHECK (mini_grid_sites >= 0),
    solar_facility_projects INTEGER CHECK (solar_facility_projects >= 0),
    illustrative_tariff NUMERIC CHECK (illustrative_tariff >= 0),
    population BIGINT CHECK (population >= 0),
    UNIQUE (dataset_id, state_id, reporting_year)
);

CREATE TABLE energy_projects (
    id SERIAL PRIMARY KEY,
    dataset_id INTEGER NOT NULL REFERENCES datasets(id),
    state_id INTEGER NOT NULL REFERENCES states(id),
    external_id TEXT NOT NULL,
    project_name TEXT,
    project_type TEXT,
    status TEXT,
    commissioning_year INTEGER,
    location geometry(Point, 4326),
    UNIQUE (dataset_id, external_id)
);

CREATE INDEX projects_location_gix
ON energy_projects USING GIST (location);

CREATE TABLE import_runs (
    id SERIAL PRIMARY KEY,
    dataset_id INTEGER REFERENCES datasets(id),
    filename TEXT NOT NULL,
    status TEXT NOT NULL,
    validation_errors JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE admin_users (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
