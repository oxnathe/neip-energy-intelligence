import { useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

type AdminDataset = {
  id: number;
  name: string;
  provenance?: string;
  is_published: boolean;
  created_at?: string;
  record_count: number;
  latest_import_status?: string | null;
  latest_import_filename?: string | null;
  validation_errors?: unknown;
};

type UploadResult = {
  status: string;
  dataset_id?: number;
  import_run_id?: number;
  records?: number;
  published?: boolean;
  errors?: string[];
};

type Props = {
  onBack: () => void;
};

export default function AdminDashboard({ onBack }: Props) {
  const [adminKey, setAdminKey] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [datasets, setDatasets] = useState<AdminDataset[]>([]);
  const [datasetName, setDatasetName] = useState("");
  const [provenance, setProvenance] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);

  async function loadDatasets(key = adminKey) {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/api/admin/datasets`, {
        headers: { "X-Admin-Key": key },
      });

      if (!response.ok) {
        throw new Error(
          response.status === 401 || response.status === 403
            ? "Admin authentication failed."
            : `Could not load datasets (HTTP ${response.status}).`
        );
      }

      const data: AdminDataset[] = await response.json();
      setDatasets(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load datasets.");
    } finally {
      setLoading(false);
    }
  }

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!adminKey.trim()) {
      setError("Enter your admin key.");
      return;
    }

    await loadDatasets(adminKey);
    // Authentication is confirmed by the successful dataset-list request.
    try {
      const response = await fetch(`${API}/api/admin/datasets`, {
        headers: { "X-Admin-Key": adminKey },
      });

      if (response.ok) {
        setAuthenticated(true);
        setMessage("Admin access verified.");
      } else {
        setAuthenticated(false);
        setError("Invalid admin key. Access denied.");
      }
    } catch {
      setAuthenticated(false);
      setError("Cannot connect to the NEIP API. Check that FastAPI is running.");
    }
  }

  async function uploadWorkbook(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMessage("");
    setUploadResult(null);

    if (!file) {
      setError("Choose an Excel workbook first.");
      return;
    }

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("Only .xlsx Excel workbooks are supported.");
      return;
    }

    if (!datasetName.trim() || !provenance.trim()) {
      setError("Enter both the dataset name and provenance.");
      return;
    }

    const form = new FormData();
    form.append("file", file);
    form.append("name", datasetName.trim());
    form.append("provenance", provenance.trim());

    setUploading(true);

    try {
      const response = await fetch(`${API}/api/admin/datasets/upload`, {
        method: "POST",
        headers: { "X-Admin-Key": adminKey },
        body: form,
      });

      const result = await response.json();

      if (!response.ok) {
        const details = Array.isArray(result.detail)
          ? result.detail.map((item: unknown) =>
              typeof item === "string" ? item : JSON.stringify(item)
            ).join("; ")
          : typeof result.detail === "string"
            ? result.detail
            : `Upload failed (HTTP ${response.status}).`;

        throw new Error(details);
      }

      setUploadResult(result as UploadResult);

      if (result.status === "validated") {
        setMessage(
          `Workbook validated successfully. ${result.records} state records imported as draft dataset #${result.dataset_id}.`
        );
        setDatasetName("");
        setProvenance("");
        setFile(null);

        const input = document.getElementById(
          "neip-excel-file"
        ) as HTMLInputElement | null;

        if (input) input.value = "";

        await loadDatasets();
      } else {
        setMessage("Upload completed. Review the validation result below.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Workbook upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function publishDataset(dataset: AdminDataset) {
    if (dataset.is_published) return;

    const confirmed = window.confirm(
      `Publish "${dataset.name}"? It will become available on the public dashboard.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/api/admin/datasets/${dataset.id}/publish`,
        {
          method: "POST",
          headers: { "X-Admin-Key": adminKey },
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof result.detail === "string"
            ? result.detail
            : `Publishing failed (HTTP ${response.status}).`
        );
      }

      setMessage(`Dataset "${dataset.name}" has been published.`);
      await loadDatasets();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publishing failed.");
    }
  }

  function logout() {
    setAdminKey("");
    setAuthenticated(false);
    setDatasets([]);
    setFile(null);
    setUploadResult(null);
    setMessage("");
    setError("");
  }

  return (
    <main className="neip-admin-page min-h-screen">
      <header className="neip-liquid-admin-header text-white px-5 py-5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div>
            <p className="text-emerald-400 font-bold tracking-widest text-sm">
              NEIP / ADMIN
            </p>
            <h1 className="text-xl md:text-2xl font-semibold">
              Dataset Management
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Secure energy intelligence administration
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={onBack}
              className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800"
            >
              Public dashboard
            </button>

            {authenticated && (
              <button
                onClick={logout}
                className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium hover:bg-red-700"
              >
                Logout
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
        {!authenticated ? (
          <section className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm mt-8">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 grid place-items-center text-2xl mb-5">
              🔐
            </div>

            <h2 className="text-2xl font-bold">Administrator access</h2>
            <p className="text-slate-600 text-sm mt-2">
              Enter your private NEIP admin key to manage datasets.
            </p>

            <form onSubmit={login} className="space-y-4 mt-6">
              <div>
                <label
                  htmlFor="neip-admin-key"
                  className="block text-sm font-medium mb-2"
                >
                  Admin key
                </label>
                <input
                  id="neip-admin-key"
                  type="password"
                  autoComplete="current-password"
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                  placeholder="Enter admin key"
                  className="w-full border border-slate-300 rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-700 text-white rounded-lg py-3 font-semibold hover:bg-emerald-800 disabled:opacity-50"
              >
                {loading ? "Verifying..." : "Secure login"}
              </button>
            </form>

            <p className="text-xs text-slate-500 mt-5">
              Your key is held in page memory only and is cleared when you log out or refresh the page.
            </p>
          </section>
        ) : (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                ["Total datasets", datasets.length],
                ["Published", datasets.filter((d) => d.is_published).length],
                ["Drafts", datasets.filter((d) => !d.is_published).length],
              ].map(([label, value]) => (
                <article
                  key={String(label)}
                  className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
                >
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="text-3xl font-bold text-emerald-700 mt-2">
                    {value}
                  </p>
                </article>
              ))}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 md:p-7 shadow-sm">
              <div className="mb-5">
                <h2 className="text-xl font-bold">Upload energy dataset</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Upload a validated Excel workbook to create a draft dataset.
                </p>
              </div>

              <form onSubmit={uploadWorkbook} className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2" htmlFor="dataset-name">
                    Dataset name
                  </label>
                  <input
                    id="dataset-name"
                    value={datasetName}
                    onChange={(e) => setDatasetName(e.target.value)}
                    placeholder="e.g. Nigeria Energy Indicators 2026"
                    className="w-full border border-slate-300 rounded-lg px-3 py-3"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2" htmlFor="dataset-provenance">
                    Data provenance / source
                  </label>
                  <input
                    id="dataset-provenance"
                    value={provenance}
                    onChange={(e) => setProvenance(e.target.value)}
                    placeholder="Source, reporting period and notes"
                    className="w-full border border-slate-300 rounded-lg px-3 py-3"
                    required
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-2" htmlFor="neip-excel-file">
                    Excel workbook (.xlsx)
                  </label>
                  <input
                    id="neip-excel-file"
                    type="file"
                    accept=".xlsx"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="w-full border border-slate-300 rounded-lg p-3"
                    required
                  />
                  <p className="text-xs text-slate-500 mt-2">
                    Required worksheet: State_Indicators. Maximum file size: 5 MB.
                  </p>
                </div>

                <div className="md:col-span-2">
                  <button
                    type="submit"
                    disabled={uploading}
                    className="bg-emerald-700 text-white rounded-lg px-6 py-3 font-semibold hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {uploading ? "Uploading and validating..." : "Upload and validate"}
                  </button>
                </div>
              </form>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 md:p-7 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-xl font-bold">Dataset registry</h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Review imported datasets and publish validated drafts.
                  </p>
                </div>

                <button
                  onClick={() => loadDatasets()}
                  disabled={loading}
                  className="border border-slate-300 rounded-lg px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  {loading ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {datasets.length === 0 && !loading ? (
                <p className="text-slate-500 py-6">No datasets found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-3 pr-4">Dataset</th>
                        <th className="py-3 pr-4">Records</th>
                        <th className="py-3 pr-4">Import status</th>
                        <th className="py-3 pr-4">Publication</th>
                        <th className="py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {datasets.map((dataset) => (
                        <tr key={dataset.id} className="border-b border-slate-100 align-top">
                          <td className="py-4 pr-4 min-w-52">
                            <p className="font-semibold">{dataset.name}</p>
                            <p className="text-xs text-slate-500 mt-1">
                              ID #{dataset.id}
                            </p>
                            <p className="text-xs text-slate-500 mt-1 max-w-xs">
                              {dataset.provenance || "No provenance supplied"}
                            </p>
                          </td>
                          <td className="py-4 pr-4">{dataset.record_count}</td>
                          <td className="py-4 pr-4">
                            {dataset.latest_import_status || "Seeded dataset"}
                            {dataset.latest_import_filename && (
                              <p className="text-xs text-slate-500 mt-1">
                                {dataset.latest_import_filename}
                              </p>
                            )}
                          </td>
                          <td className="py-4 pr-4">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                              dataset.is_published
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}>
                              {dataset.is_published ? "Published" : "Draft"}
                            </span>
                          </td>
                          <td className="py-4">
                            {dataset.is_published ? (
                              <span className="text-xs text-slate-500">Live</span>
                            ) : (
                              <button
                                onClick={() => publishDataset(dataset)}
                                disabled={dataset.latest_import_status !== "validated"}
                                title={
                                  dataset.latest_import_status !== "validated"
                                    ? "Only validated imports can be published."
                                    : "Publish this dataset"
                                }
                                className="rounded-lg bg-emerald-700 text-white px-3 py-2 text-xs font-semibold hover:bg-emerald-800 disabled:bg-slate-300 disabled:text-slate-500"
                              >
                                Publish
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {message && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg p-4 text-sm">
            {message}
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 text-sm">
            {error}
          </div>
        )}

        {uploadResult && (
          <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold">Latest import result</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
              <div>
                <p className="text-slate-500">Status</p>
                <p className="font-semibold">{uploadResult.status}</p>
              </div>
              <div>
                <p className="text-slate-500">Records</p>
                <p className="font-semibold">{uploadResult.records ?? "—"}</p>
              </div>
              <div>
                <p className="text-slate-500">Dataset ID</p>
                <p className="font-semibold">{uploadResult.dataset_id ?? "—"}</p>
              </div>
              <div>
                <p className="text-slate-500">Import run ID</p>
                <p className="font-semibold">{uploadResult.import_run_id ?? "—"}</p>
              </div>
            </div>

            {uploadResult.errors && uploadResult.errors.length > 0 && (
              <ul className="list-disc pl-5 mt-4 text-sm text-red-700 space-y-1">
                {uploadResult.errors.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        )}

        <footer className="text-xs text-slate-500">
          NEIP Administration · Protected by server-side admin-key authentication.
        </footer>
      </div>
    </main>
  );
}
