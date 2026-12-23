import { useEffect, useState } from "react";
import type { FeatureCollection } from "geojson";
import NigeriaMap from "./components/NigeriaMap";
import AnalyticsCharts from "./components/AnalyticsCharts";
import AdminDashboard from "./components/AdminDashboard";

type Dataset = {
  id: number;
  name: string;
  provenance?: string;
};

type Indicator = {
  state_name: string;
  reporting_year: number;
  electricity_access_pct: number | null;
  grid_reliability_pct: number | null;
  clean_cooking_pct: number | null;
  mini_grid_sites: number | null;
  population: number | null;
};

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function average(
  rows: Indicator[],
  key: "electricity_access_pct" |
       "grid_reliability_pct" |
       "clean_cooking_pct"
) {
  const values = rows
    .map((row) => row[key])
    .filter((value): value is number =>
      typeof value === "number" && Number.isFinite(value)
    );

  if (!values.length) return "N/A";

  return `${(
    values.reduce((a, b) => a + b, 0) / values.length
  ).toFixed(1)}%`;
}

export default function App() {
  const [view, setView] = useState<"public" | "admin">("public");
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [datasetId, setDatasetId] = useState<number | null>(null);
  const [rows, setRows] = useState<Indicator[]>([]);
  const [map, setMap] = useState<FeatureCollection | null>(null);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/api/datasets`)
      .then((r) => {
        if (!r.ok) throw new Error(`Datasets: HTTP ${r.status}`);
        return r.json();
      })
      .then((data: Dataset[]) => {
        setDatasets(data);
        if (data.length) {
          setDatasetId(data[0].id);
        } else {
          setError("No published datasets found.");
          setLoading(false);
        }
      })
      .catch((e: Error) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (datasetId === null) return;

    Promise.all([
      fetch(`${API}/api/datasets/${datasetId}/indicators`)
        .then((r) => {
          if (!r.ok) throw new Error(`Indicators: HTTP ${r.status}`);
          return r.json();
        }),
      fetch(`${API}/api/datasets/${datasetId}/map?year=2025`)
        .then((r) => {
          if (!r.ok) throw new Error(`Map: HTTP ${r.status}`);
          return r.json();
        }),
    ])
      .then(([indicators, features]) => {
        setRows(
          Array.isArray(indicators)
            ? indicators
            : indicators.indicators ?? []
        );
        setMap(features);
        setSelected("");
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [datasetId]);

  const state = rows.find((r) => r.state_name === selected);
  const dataset = datasets.find((d) => d.id === datasetId);

  const metrics = [
    ["States / FCT", String(new Set(rows.map((r) => r.state_name)).size)],
    ["Average electricity access", average(rows, "electricity_access_pct")],
    ["Average clean cooking", average(rows, "clean_cooking_pct")],
    ["Average grid reliability", average(rows, "grid_reliability_pct")],
  ];

  if (view === "admin") {
    return <AdminDashboard onBack={() => setView("public")} />;
  }

  return (
    <main className="min-h-screen">
      <header className="bg-slate-950 text-white px-6 py-5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div>
            <p className="text-emerald-400 font-bold tracking-widest text-sm">
              NEIP
            </p>
            <h1 className="text-xl md:text-2xl font-semibold">
              Nigeria Energy Intelligence Platform
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden md:block text-slate-300 text-sm">Public Dashboard</span>
            <button
              onClick={() => setView("admin")}
              className="rounded-lg bg-emerald-700 hover:bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Admin
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">Energy overview</h2>
            <p className="text-slate-600">
              State-level energy access and performance
            </p>
          </div>

          <select
            aria-label="Select dataset"
            className="bg-white border border-slate-300 rounded-lg px-3 py-2"
            value={datasetId ?? ""}
            onChange={(e) => setDatasetId(Number(e.target.value))}
          >
            {!datasets.length && <option value="">Select dataset</option>}
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        {error && (
          <div className="bg-red-50 text-red-800 p-4 rounded-lg">
            API error: {error}. Check that FastAPI is running.
          </div>
        )}

        {loading && <p className="text-slate-500">Loading dashboard...</p>}

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {metrics.map(([label, value]) => (
            <article
              key={label}
              className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
            >
              <p className="text-sm text-slate-600">{label}</p>
              <p className="text-3xl font-bold text-emerald-700 mt-2">
                {value}
              </p>
            </article>
          ))}
        </section>

        <section className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <h3 className="text-lg font-semibold">Electricity access map</h3>
            <p className="text-sm text-slate-500 mb-4">
              Select a state to view its indicators.
            </p>

            {map && <NigeriaMap data={map} onSelect={setSelected} />}

            <div className="flex flex-wrap gap-3 mt-4 text-xs text-slate-600">
              {[
                ["#dc2626", "0–19%"],
                ["#f97316", "20–39%"],
                ["#facc15", "40–59%"],
                ["#10b981", "60–79%"],
                ["#047857", "80%+"],
                ["#94a3b8", "No data"],
              ].map(([color, label]) => (
                <span key={label} className="flex items-center gap-1">
                  <span
                    className="w-3 h-3 rounded-sm"
                    style={{ background: color }}
                  />
                  {label}
                </span>
              ))}
            </div>
          </div>

          <aside className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h3 className="text-lg font-semibold">State details</h3>

            {state ? (
              <div className="mt-4 space-y-4">
                <p className="text-xl font-bold text-emerald-700">
                  {state.state_name}
                </p>

                {[
                  ["Electricity access", state.electricity_access_pct],
                  ["Grid reliability", state.grid_reliability_pct],
                  ["Clean cooking", state.clean_cooking_pct],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="border-b border-slate-100 pb-3"
                  >
                    <p className="text-sm text-slate-500">{label}</p>
                    <p className="font-semibold">
                      {value == null ? "N/A" : `${value}%`}
                    </p>
                  </div>
                ))}

                <p className="text-sm">
                  Reporting year: {state.reporting_year}
                </p>
              </div>
            ) : (
              <p className="text-slate-500 mt-4">
                Click a state on the map.
              </p>
            )}
          </aside>
        </section>

        <AnalyticsCharts rows={rows} selected={selected} />

        <footer className="text-xs text-slate-500 space-y-1">
          <p>Boundaries: geoBoundaries gbOpen, Nigeria ADM1, CC BY 4.0.</p>
          <p>Dataset provenance: {dataset?.provenance ?? "See documentation."}</p>
          <p>Demo energy indicators are synthetic and not official statistics.</p>
        </footer>
      </div>
    </main>
  );
}
