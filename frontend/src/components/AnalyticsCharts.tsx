import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell
} from "recharts";

type Indicator = {
  state_name: string;
  electricity_access_pct: number | null;
  grid_reliability_pct: number | null;
  clean_cooking_pct: number | null;
};

type Props = {
  rows: Indicator[];
  selected: string;
};

export default function AnalyticsCharts({ rows, selected }: Props) {
  const lowest = rows
    .filter((r) => r.electricity_access_pct != null)
    .sort((a, b) =>
      (a.electricity_access_pct ?? 0) -
      (b.electricity_access_pct ?? 0)
    )
    .slice(0, 10);

  const state = rows.find((r) => r.state_name === selected);

  const comparison = state ? [
    { indicator: "Electricity access", value: state.electricity_access_pct },
    { indicator: "Grid reliability", value: state.grid_reliability_pct },
    { indicator: "Clean cooking", value: state.clean_cooking_pct },
  ] : [];

  return (
    <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      <article className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <h3 className="text-lg font-semibold">Lowest electricity access</h3>
        <p className="text-sm text-slate-500 mb-4">
          Up to 10 states/FCT, ranked by access percentage.
        </p>

        {lowest.length ? (
          <ResponsiveContainer width="100%" height={360}>
            <BarChart
              data={lowest}
              layout="vertical"
              margin={{ top: 5, right: 20, bottom: 5, left: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} unit="%" />
              <YAxis type="category" dataKey="state_name" width={95} />
              <Tooltip formatter={(value) => `${value}%`} />
              <Bar dataKey="electricity_access_pct" name="Access" fill="#059669" radius={4} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-slate-500">No access data available.</p>
        )}
      </article>

      <article className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <h3 className="text-lg font-semibold">State indicator comparison</h3>
        <p className="text-sm text-slate-500 mb-4">
          {state ? state.state_name : "Select a state on the map."}
        </p>

        {state ? (
          <ResponsiveContainer width="100%" height={360}>
            <BarChart data={comparison} margin={{ top: 10, right: 10, bottom: 10, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="indicator" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} unit="%" />
              <Tooltip formatter={(value) => `${value}%`} />
              <Bar dataKey="value" name="Indicator" radius={[5, 5, 0, 0]}>
                {comparison.map((item, i) => (
                  <Cell key={item.indicator} fill={["#059669", "#2563eb", "#d97706"][i]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[360px] flex items-center justify-center text-slate-500 text-sm">
            Click a state to display its indicators.
          </div>
        )}
      </article>
    </section>
  );
}
