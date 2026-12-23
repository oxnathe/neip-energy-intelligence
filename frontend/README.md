# Nigeria Energy Intelligence Platform (NEIP)

NEIP is an energy intelligence dashboard for exploring Nigeria's state-level energy indicators, geographic data, and energy projects.

## Technology
- React, TypeScript and Vite
- Tailwind CSS
- FastAPI backend
- PostgreSQL and PostGIS
- Leaflet and Recharts

## Requirements
- Node.js
- pnpm
- Python 3.12+
- Docker Desktop

## Frontend setup
Run pnpm install to install dependencies.
Configure frontend/.env.local with VITE_API_URL=http://127.0.0.1:8000
Run pnpm dev to start the frontend.
Run pnpm build to create a production build.

## Backend
The FastAPI backend is located in backend/.

## Database
PostgreSQL and PostGIS are configured through compose.yml.
Copy .env.example to .env and replace placeholder credentials before running.

## Data attribution
See docs/data-attribution.md.

Synthetic demonstration datasets are illustrative and are not official statistics.
