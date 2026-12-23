import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import type { FeatureCollection, Feature } from "geojson";
import type { PathOptions } from "leaflet";

type Props = {
  data: FeatureCollection;
  onSelect: (name: string) => void;
};

function getColor(value: number): string {
  if (!Number.isFinite(value)) return "#94a3b8";
  if (value >= 80) return "#047857";
  if (value >= 60) return "#10b981";
  if (value >= 40) return "#facc15";
  if (value >= 20) return "#f97316";
  return "#dc2626";
}

function styleFeature(feature?: Feature): PathOptions {
  const raw = feature?.properties?.electricity_access_pct;
  const value = raw == null ? NaN : Number(raw);

  return {
    fillColor: getColor(value),
    fillOpacity: 0.78,
    color: "#ffffff",
    weight: 1.5,
  };
}

export default function NigeriaMap({ data, onSelect }: Props) {
  return (
    <MapContainer
      center={[9.1, 8.7]}
      zoom={6}
      scrollWheelZoom={false}
      style={{ height: 480, width: "100%", borderRadius: 12 }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <GeoJSON
        key={JSON.stringify(data.features.map(
          (feature) => feature.properties
        ))}
        data={data}
        style={styleFeature}
        onEachFeature={(feature, layer) => {
          const p = feature.properties ?? {};
          const name = String(
            p.state_name ?? p.name ?? p.name_1 ?? "Unknown"
          );
          const value = p.electricity_access_pct;

          const tooltip = document.createElement("span");
          tooltip.textContent =
            `${name}: ${value == null ? "N/A" : `${value}%`}`;

          layer.bindTooltip(tooltip);
          layer.on("click", () => onSelect(name));
        }}
      />
    </MapContainer>
  );
}
