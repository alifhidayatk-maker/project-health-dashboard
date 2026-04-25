import React, { useEffect, useMemo, useState } from "react";

const SHEET_API_URL = import.meta.env.PROD
  ? "/api/sheet"
  : "https://script.google.com/macros/s/AKfycbxUnIg79asOSAKjOEmvHe1QNWgVBiq7i-QL5HHTy9ie6DRDy8-A-a14S6RboIbdeZf6FA/exec";

const dimensions = [
  "Schedule",
  "Budget Performance",
  "Scope of Work",
  "Quality",
  "Health & Safety",
  "Resource Availability",
  "Stakeholders",
  "Overall Assessment",
];

const statusOptions = ["Green", "Amber", "Red"];
const trendOptions = ["Improving", "Stable", "Deteriorating"];

const fallbackRows = [
  {
    id: 1,
    period: "Jan-2026",
    projectId: "PRJ-001",
    projectName: "Coastal Access Upgrade",
    manager: "A. Smith",
    sponsor: "J. Brown",
    dimension: "Schedule",
    currentValue: "68% progress",
    targetValue: "75% progress",
    variance: "-7%",
    status: "Amber",
    trend: "Deteriorating",
    keyIssue: "Milestone 3 delayed due to late design approval",
    recommendedAction: "Re-baseline schedule and prioritise critical activities",
    owner: "Project Manager",
    dueDate: "2026-02-15",
    evidence: "Updated programme file",
  },
];

function statusWeight(status) {
  if (status === "Red") return 3;
  if (status === "Amber") return 2;
  if (status === "Green") return 1;
  return 0;
}

function getOverallStatus(rows) {
  const red = rows.filter((row) => row.status === "Red").length;
  const amber = rows.filter((row) => row.status === "Amber").length;

  if (red > 0) return "Red";
  if (amber > 0) return "Amber";
  return "Green";
}

function isCritical(row) {
  return row.status === "Red" || (row.status === "Amber" && row.trend === "Deteriorating");
}

function normalizeStatus(status) {
  const value = String(status || "").trim();
  return statusOptions.includes(value) ? value : "Green";
}

function normalizeTrend(trend) {
  const value = String(trend || "").trim();
  return trendOptions.includes(value) ? value : "Stable";
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toISOString().slice(0, 10);
}

function formatPeriod(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" }).replace(" ", "-");
}

function statusClasses(status) {
  if (status === "Green") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (status === "Amber") return "bg-amber-100 text-amber-800 border-amber-200";
  if (status === "Red") return "bg-rose-100 text-rose-800 border-rose-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

function statusDot(status) {
  if (status === "Green") return "bg-emerald-500";
  if (status === "Amber") return "bg-amber-500";
  if (status === "Red") return "bg-rose-500";
  return "bg-slate-400";
}

function trendSymbol(trend) {
  if (trend === "Improving") return "↗";
  if (trend === "Deteriorating") return "↘";
  if (trend === "Stable") return "→";
  return "—";
}

function safeCsvValue(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function getDimensionHealth(rows) {
  return dimensions.map((dimension) => {
    const items = rows.filter((row) => row.dimension === dimension);

    if (!items.length) {
      return {
        dimension,
        status: "No Data",
        trend: "-",
        issue: "No input yet",
      };
    }

    const worst = items.reduce((a, b) =>
      statusWeight(b.status) > statusWeight(a.status) ? b : a
    );

    return {
      dimension,
      status: worst.status,
      trend: worst.trend,
      issue: worst.keyIssue || "No issue recorded",
    };
  });
}

function emptyForm() {
  return {
    period: "Feb-2026",
    projectId: "PRJ-NEW",
    projectName: "New Project",
    manager: "",
    sponsor: "",
    dimension: "Schedule",
    currentValue: "",
    targetValue: "",
    variance: "",
    status: "Green",
    trend: "Stable",
    keyIssue: "",
    recommendedAction: "",
    owner: "",
    dueDate: "",
    evidence: "",
  };
}

export default function App() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyForm());
  const [selectedProject, setSelectedProject] = useState("All Projects");
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSheetData() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(SHEET_API_URL);

        if (!response.ok) {
          throw new Error(`Failed to fetch sheet data: ${response.status}`);
        }

        const data = await response.json();

        const cleanedRows = data.map((row, index) => ({
          id: row.id || index + 1,
          period: formatPeriod(row.period),
          projectId: row.projectId || "",
          projectName: row.projectName || "",
          manager: row.manager || "",
          sponsor: row.sponsor || "",
          dimension: row.dimension || "",
          currentValue: row.currentValue || "",
          targetValue: row.targetValue || "",
          variance: String(row.variance ?? ""),
          status: normalizeStatus(row.status),
          trend: normalizeTrend(row.trend),
          keyIssue: row.keyIssue || "",
          recommendedAction: row.recommendedAction || "",
          owner: row.owner || "",
          dueDate: formatDate(row.dueDate),
          evidence: row.evidence || "",
        }));

        setRows(cleanedRows);
      } catch (err) {
        setError(err.message || "Unable to load data from Google Sheet");
        setRows(fallbackRows);
      } finally {
        setLoading(false);
      }
    }

    loadSheetData();
  }, []);

  const projects = useMemo(() => {
    const projectLabels = rows.map((row) => `${row.projectId} — ${row.projectName}`);
    return ["All Projects", ...Array.from(new Set(projectLabels))];
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const projectMatch =
        selectedProject === "All Projects" || selectedProject.startsWith(row.projectId);

      const statusMatch = selectedStatus === "All Status" || row.status === selectedStatus;

      const searchableText = [
        row.projectId,
        row.projectName,
        row.dimension,
        row.keyIssue,
        row.recommendedAction,
        row.owner,
        row.evidence,
      ]
        .join(" ")
        .toLowerCase();

      const queryMatch = !query || searchableText.includes(query.toLowerCase());

      return projectMatch && statusMatch && queryMatch;
    });
  }, [rows, selectedProject, selectedStatus, query]);

  const summary = useMemo(() => {
    const green = filteredRows.filter((row) => row.status === "Green").length;
    const amber = filteredRows.filter((row) => row.status === "Amber").length;
    const red = filteredRows.filter((row) => row.status === "Red").length;
    const deteriorating = filteredRows.filter((row) => row.trend === "Deteriorating").length;
    const criticalActions = filteredRows.filter(isCritical).length;
    const overall = filteredRows.length ? getOverallStatus(filteredRows) : "No Data";

    return {
      green,
      amber,
      red,
      deteriorating,
      criticalActions,
      overall,
    };
  }, [filteredRows]);

  const dimensionHealth = useMemo(() => getDimensionHealth(filteredRows), [filteredRows]);

const criticalIssues = useMemo(() => {
  return filteredRows
    .filter(
      (row) =>
        row.status === "Red" ||
        (row.status === "Amber" && row.trend === "Deteriorating")
    )
    .slice(0, 6);
}, [filteredRows]);
  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function addRow(event) {
    event.preventDefault();

    const newRow = {
      id: Date.now(),
      ...form,
      projectId: form.projectId.trim() || "PRJ-NEW",
      projectName: form.projectName.trim() || "Untitled Project",
    };

    setRows((current) => [...current, newRow]);
    setForm(emptyForm());
  }

  function deleteRow(id) {
    setRows((current) => current.filter((row) => row.id !== id));
  }

  function exportCsv() {
    const headers = [
      "period",
      "projectId",
      "projectName",
      "manager",
      "sponsor",
      "dimension",
      "currentValue",
      "targetValue",
      "variance",
      "status",
      "trend",
      "keyIssue",
      "recommendedAction",
      "owner",
      "dueDate",
      "evidence",
    ];

    const csv = [
      headers.join(","),
      ...rows.map((row) => headers.map((header) => safeCsvValue(row[header])).join(",")),
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "project-health-dashboard-input.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Project Assurance & Health-Check Framework
              </p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight">
                Project Health Dashboard
              </h1>
              <p className="mt-2 max-w-3xl text-slate-600">
                Online dashboard for assessing eight project health parameters using RAG
                status, trend direction, key issues, and recommended actions.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {loading
                  ? "Loading live data from Google Sheets..."
                  : error
                  ? "Using fallback data because live Google Sheet data could not be loaded."
                  : "Live data loaded successfully from Google Sheets."}
              </p>
            </div>

            <button
              onClick={exportCsv}
              className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-slate-700"
            >
              Export CSV
            </button>
          </div>
        </header>

        {error && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            Google Sheet connection warning: {error}
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-6">
          <MetricCard title="Overall Health" value={summary.overall} status={summary.overall} />
          <MetricCard title="Green" value={summary.green} status="Green" />
          <MetricCard title="Amber" value={summary.amber} status="Amber" />
          <MetricCard title="Red" value={summary.red} status="Red" />
          <MetricCard title="Deteriorating" value={summary.deteriorating} />
          <MetricCard title="Critical Actions" value={summary.criticalActions} />
        </section>
<section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-2">
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 className="text-xl font-semibold">Portfolio Risk Summary</h2>
        <p className="mt-1 text-sm text-slate-500">
          Current portfolio condition based on RAG status and trend movement.
        </p>
      </div>
      <StatusBadge status={summary.overall} />
    </div>

    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
      <div className="rounded-2xl bg-rose-50 p-4">
        <p className="text-sm font-medium text-rose-700">Immediate attention</p>
        <p className="mt-2 text-3xl font-bold text-rose-900">{summary.red}</p>
        <p className="mt-1 text-sm text-rose-700">
          Red items requiring escalation
        </p>
      </div>

      <div className="rounded-2xl bg-amber-50 p-4">
        <p className="text-sm font-medium text-amber-700">At risk</p>
        <p className="mt-2 text-3xl font-bold text-amber-900">{summary.amber}</p>
        <p className="mt-1 text-sm text-amber-700">
          Amber items requiring monitoring
        </p>
      </div>

      <div className="rounded-2xl bg-slate-100 p-4">
        <p className="text-sm font-medium text-slate-700">Trend concern</p>
        <p className="mt-2 text-3xl font-bold text-slate-900">
          {summary.deteriorating}
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Deteriorating items this cycle
        </p>
      </div>
    </div>
  </div>

  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
    <h2 className="text-xl font-semibold">Critical Issues</h2>
    <p className="mt-1 text-sm text-slate-500">
      Red items and Amber items with deteriorating trend.
    </p>

    <div className="mt-4 space-y-3">
      {criticalIssues.map((row) => (
        <div key={row.id} className="rounded-2xl border border-slate-200 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {row.projectId} · {row.dimension}
              </p>
              <p className="mt-1 text-sm text-slate-600">{row.keyIssue}</p>
            </div>
            <StatusBadge status={row.status} />
          </div>

          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <span className="font-semibold">Action:</span>{" "}
            {row.recommendedAction}
          </div>

          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
            <span>Owner: {row.owner || "Not assigned"}</span>
            <span>·</span>
            <span>Due: {row.dueDate || "No due date"}</span>
          </div>
        </div>
      ))}

      {!criticalIssues.length && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          No critical issues identified under the current filter.
        </div>
      )}
    </div>
  </div>
</section>
        <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-2">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-xl font-semibold">Eight Key Parameters Assessment</h2>
                <p className="text-sm text-slate-500">
                  When multiple projects are selected, each card shows the worst recorded
                  status for that dimension.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={selectedProject}
                  onChange={(event) => setSelectedProject(event.target.value)}
                >
                  {projects.map((project) => (
                    <option key={project}>{project}</option>
                  ))}
                </select>

                <select
                  className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  value={selectedStatus}
                  onChange={(event) => setSelectedStatus(event.target.value)}
                >
                  {["All Status", ...statusOptions].map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              {dimensionHealth.map((item) => (
                <div
                  key={item.dimension}
                  className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{item.dimension}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                        {item.issue}
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>

                  <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                    <span className="text-lg leading-none">{trendSymbol(item.trend)}</span>
                    <span>{item.trend}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">New Health-Check Input</h2>
            <p className="mt-1 text-sm text-slate-500">
              This form adds data locally in the browser. It does not write back to Google
              Sheets yet.
            </p>

            <form onSubmit={addRow} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Input label="Period" value={form.period} onChange={(v) => updateForm("period", v)} />
                <Input
                  label="Project ID"
                  value={form.projectId}
                  onChange={(v) => updateForm("projectId", v)}
                />
              </div>

              <Input
                label="Project Name"
                value={form.projectName}
                onChange={(v) => updateForm("projectName", v)}
              />

              <div className="grid grid-cols-2 gap-3">
                <Input label="Manager" value={form.manager} onChange={(v) => updateForm("manager", v)} />
                <Input label="Sponsor" value={form.sponsor} onChange={(v) => updateForm("sponsor", v)} />
              </div>

              <Select
                label="Dimension"
                value={form.dimension}
                options={dimensions}
                onChange={(v) => updateForm("dimension", v)}
              />

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Current Value"
                  value={form.currentValue}
                  onChange={(v) => updateForm("currentValue", v)}
                />
                <Input
                  label="Target Value"
                  value={form.targetValue}
                  onChange={(v) => updateForm("targetValue", v)}
                />
              </div>

              <Input
                label="Variance"
                value={form.variance}
                onChange={(v) => updateForm("variance", v)}
              />

              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Status"
                  value={form.status}
                  options={statusOptions}
                  onChange={(v) => updateForm("status", v)}
                />
                <Select
                  label="Trend"
                  value={form.trend}
                  options={trendOptions}
                  onChange={(v) => updateForm("trend", v)}
                />
              </div>

              <Textarea
                label="Key Issue"
                value={form.keyIssue}
                onChange={(v) => updateForm("keyIssue", v)}
              />

              <Textarea
                label="Recommended Action"
                value={form.recommendedAction}
                onChange={(v) => updateForm("recommendedAction", v)}
              />

              <div className="grid grid-cols-2 gap-3">
                <Input label="Owner" value={form.owner} onChange={(v) => updateForm("owner", v)} />
                <Input
                  label="Due Date"
                  type="date"
                  value={form.dueDate}
                  onChange={(v) => updateForm("dueDate", v)}
                />
              </div>

              <Input
                label="Evidence Source"
                value={form.evidence}
                onChange={(v) => updateForm("evidence", v)}
              />

              <button
                type="submit"
                className="w-full rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
              >
                Add Input
              </button>
            </form>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Health-Check Input Register</h2>
              <p className="text-sm text-slate-500">
                Operational input records that feed the dashboard.
              </p>
            </div>

            <div className="w-full md:w-80">
              <input
                className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm"
                placeholder="Search issue, action, owner..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  {[
                    "Project",
                    "Dimension",
                    "Current / Target",
                    "Status",
                    "Trend",
                    "Key Issue",
                    "Recommended Action",
                    "Owner",
                    "Due",
                    "",
                  ].map((header) => (
                    <th key={header} className="px-4 py-3 text-left font-semibold">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 align-top">
                      <div className="font-semibold">{row.projectId}</div>
                      <div className="text-slate-500">{row.projectName}</div>
                    </td>

                    <td className="px-4 py-3 align-top font-medium">{row.dimension}</td>

                    <td className="px-4 py-3 align-top">
                      <div>{row.currentValue}</div>
                      <div className="text-slate-500">Target: {row.targetValue}</div>
                      <div className="text-slate-500">Variance: {row.variance}</div>
                    </td>

                    <td className="px-4 py-3 align-top">
                      <StatusBadge status={row.status} />
                    </td>

                    <td className="px-4 py-3 align-top">
                      <span className="inline-flex items-center gap-2 text-slate-700">
                        <span className="text-lg leading-none">{trendSymbol(row.trend)}</span>
                        {row.trend}
                      </span>
                    </td>

                    <td className="max-w-xs px-4 py-3 align-top text-slate-700">
                      {row.keyIssue}
                    </td>

                    <td className="max-w-xs px-4 py-3 align-top text-slate-700">
                      {row.recommendedAction}
                    </td>

                    <td className="px-4 py-3 align-top">{row.owner}</td>
                    <td className="px-4 py-3 align-top">{row.dueDate}</td>

                    <td className="px-4 py-3 align-top">
                      <button
                        onClick={() => deleteRow(row.id)}
                        className="rounded-xl px-2 py-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}

                {!filteredRows.length && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                      No records match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

function MetricCard({ title, value, status }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-slate-500">{title}</div>
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-2xl border text-sm font-bold ${
            status ? statusClasses(status) : "border-slate-200 bg-slate-100 text-slate-600"
          }`}
        >
          {status === "Green" ? "✓" : status === "Amber" ? "!" : status === "Red" ? "!!" : "•"}
        </div>
      </div>

      <div className="mt-4 text-3xl font-bold">{value}</div>
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${statusClasses(
        status
      )}`}
    >
      <span className={`h-2 w-2 rounded-full ${statusDot(status)}`} />
      {status}
    </span>
  );
}

function Input({ label, value, onChange, type = "text" }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
      />
    </label>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function Textarea({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={2}
        className="mt-1 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
      />
    </label>
  );
}