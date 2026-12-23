# Geographic data attribution

Nigeria ADM1 boundaries:
- Source: geoBoundaries, gbOpen
- Country: Nigeria
- Administrative level: ADM1
- Represented year: 2022
- License: Creative Commons Attribution 4.0 International
- Source: https://www.geoboundaries.org/api/current/gbOpen/NGA/ADM1/
- License: https://creativecommons.org/licenses/by/4.0/

Processing:
- Abuja Federal Capital Territory is matched to FCT.
- Polygon geometries are converted to MultiPolygon for PostGIS.
- Reference points are generated using ST_PointOnSurface.

Energy indicators:
The NEIP Synthetic Demo 2025 dataset contains illustrative values
and must not be presented as official Nigerian energy statistics.
