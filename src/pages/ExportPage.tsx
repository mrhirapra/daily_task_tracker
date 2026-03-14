import React from "react";
import * as XLSX from "xlsx";
import toast from "react-hot-toast";
import { useAppStore, formatDuration } from "../state/appStore";
import { endOfDay, format, parseISO, startOfDay } from "date-fns";
import { computeOvertime } from "../utils/overtime";

type Scope = "all" | "completed" | "running";

type ColumnKey =
  | "project"
  | "task"
  | "description"
  | "startTime"
  | "endTime"
  | "duration"
  | "date"
  | "overtime"
  | "regularDuration"
  | "overtimeDuration";

const ALL_COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: "project", label: "Project Name" },
  { key: "task", label: "Task Name" },
  { key: "description", label: "Description" },
  { key: "startTime", label: "Start Time" },
  { key: "endTime", label: "End Time" },
  { key: "duration", label: "Duration" },
  { key: "date", label: "Date" },
  { key: "overtime", label: "Overtime" },
  { key: "regularDuration", label: "Regular Duration" },
  { key: "overtimeDuration", label: "Overtime Duration" }
];

export const ExportPage: React.FC = () => {
  const { tasks, projects, settings } = useAppStore();
  const [scope, setScope] = React.useState<Scope>("all");
  const [projectId, setProjectId] = React.useState<string>("");
  const [fromDate, setFromDate] = React.useState<string>("");
  const [toDate, setToDate] = React.useState<string>("");
  const [fileBaseName, setFileBaseName] = React.useState<string>("task-report");
  const [selectedColumns, setSelectedColumns] = React.useState<ColumnKey[]>(
    ALL_COLUMNS.map((c) => c.key)
  );

  const toggleColumn = (key: ColumnKey) => {
    setSelectedColumns((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const filteredTasks = React.useMemo(() => {
    let exportTasks = tasks;

    if (projectId) {
      exportTasks = exportTasks.filter((t) => t.projectId === projectId);
    }

    if (scope === "completed") {
      exportTasks = exportTasks.filter((t) => t.status === "completed");
    } else if (scope === "running") {
      exportTasks = exportTasks.filter((t) => t.status === "running");
    }

    if (fromDate) {
      exportTasks = exportTasks.filter((t) => {
        if (!t.startTime) return false;
        return format(parseISO(t.startTime), "yyyy-MM-dd") >= fromDate;
      });
    }

    if (toDate) {
      exportTasks = exportTasks.filter((t) => {
        if (!t.startTime) return false;
        return format(parseISO(t.startTime), "yyyy-MM-dd") <= toDate;
      });
    }

    return exportTasks;
  }, [tasks, projectId, scope, fromDate, toDate]);

  const overtimeByTask = React.useMemo(() => {
    if (filteredTasks.length === 0) return {};
    const starts = filteredTasks
      .filter((t) => t.startTime)
      .map((t) => parseISO(t.startTime));
    const ends = filteredTasks
      .filter((t) => t.endTime)
      .map((t) => parseISO(t.endTime));
    const now = new Date();
    const periodStart = starts.length
      ? startOfDay(new Date(Math.min(...starts.map((d) => d.getTime()))))
      : startOfDay(now);
    const periodEnd = ends.length
      ? endOfDay(new Date(Math.max(...ends.map((d) => d.getTime()))))
      : endOfDay(now);
    const result = computeOvertime(
      filteredTasks,
      settings ?? {},
      periodStart,
      periodEnd,
      now
    );
    return result.byTask;
  }, [filteredTasks, settings]);

  const handleExport = () => {
    if (filteredTasks.length === 0) {
      toast.error("No tasks found for the selected filters.");
      return;
    }

    if (selectedColumns.length === 0) {
      toast.error("Select at least one column to export.");
      return;
    }

    const rows = filteredTasks.map((t) => {
      const projectName =
        projects.find((p) => p.projectId === t.projectId)?.projectName ?? "Unknown";
      const base: Record<string, string> = {};

      if (selectedColumns.includes("project")) base["Project Name"] = projectName;
      if (selectedColumns.includes("task")) base["Task Name"] = t.taskName;
      if (selectedColumns.includes("description")) base.Description = t.description;
      if (selectedColumns.includes("startTime")) {
        base["Start Time"] = t.startTime
          ? format(parseISO(t.startTime), "yyyy-MM-dd HH:mm:ss")
          : "";
      }
      if (selectedColumns.includes("endTime")) {
        base["End Time"] = t.endTime
          ? format(parseISO(t.endTime), "yyyy-MM-dd HH:mm:ss")
          : "";
      }
      if (selectedColumns.includes("duration")) {
        base.Duration = formatDuration(t.totalDuration);
      }
      if (selectedColumns.includes("date")) {
        base.Date = t.startTime ? format(parseISO(t.startTime), "yyyy-MM-dd") : "";
      }
      if (selectedColumns.includes("overtime")) {
        base.Overtime = t.isOvertime ? "Yes" : "No";
      }
      const breakdown = overtimeByTask[t.taskId];
      if (selectedColumns.includes("regularDuration")) {
        base["Regular Duration"] = breakdown
          ? formatDuration(breakdown.regularSeconds)
          : formatDuration(0);
      }
      if (selectedColumns.includes("overtimeDuration")) {
        base["Overtime Duration"] = breakdown
          ? formatDuration(breakdown.overtimeSeconds)
          : formatDuration(0);
      }

      return base;
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Tasks");

    const projectSuffix =
      projectId && projects.find((p) => p.projectId === projectId)
        ? `-${projects.find((p) => p.projectId === projectId)?.projectName ?? ""}`
        : "";
    const safeProjectSuffix = projectSuffix.replace(/[^\w\-]+/g, "_");
    const safeBase = (fileBaseName || "task-report").replace(/[^\w\-]+/g, "_");
    const fileName = `${safeBase}${safeProjectSuffix}-${format(
      new Date(),
      "yyyy-MM-dd"
    )}.xlsx`;

    XLSX.writeFile(workbook, fileName);

    toast.success(
      `Exported ${filteredTasks.length} task${filteredTasks.length !== 1 ? "s" : ""
      } to “${fileName}”.`
    );
  };

  return (
    <div className="space-y-6  mx-auto w-full">
      <div className="page-header">
        <div>
          <h2 className="text-lg font-semibold text-white">Export</h2>
          <p className="text-xs text-slate-400 mt-1">
            Export your work history as Excel reports.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 items-start">
        <div className="card space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white mb-1">Export configuration</h3>
              <p className="text-xs text-slate-400">
                Filter the data and choose which fields to include, then generate a clean Excel
                report.
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span className="rounded-full bg-slate-800/70 px-3 py-1">
                Matching tasks:{" "}
                <span className="font-semibold text-slate-100">{filteredTasks.length}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 text-sm">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-300">Task scope</p>
              <div className="space-y-1">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    className="accent-primary-500"
                    checked={scope === "all"}
                    onChange={() => setScope("all")}
                  />
                  <span>All tasks</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    className="accent-primary-500"
                    checked={scope === "completed"}
                    onChange={() => setScope("completed")}
                  />
                  <span>Completed only</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    className="accent-primary-500"
                    checked={scope === "running"}
                    onChange={() => setScope("running")}
                  />
                  <span>Running only</span>
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-300">Project filter</p>
              <select
                className="select text-sm"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              >
                <option value="">All projects</option>
                {projects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectName}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500">
                Export tasks from a single project or keep all projects for a global report.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-300">Date range (start date)</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="date"
                  className="input text-xs"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
                <input
                  type="date"
                  className="input text-xs"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Optional filter based on task start date.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4 text-sm">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-300">Columns to include</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ALL_COLUMNS.map((col) => (
                  <label key={col.key} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      className="accent-primary-500"
                      checked={selectedColumns.includes(col.key)}
                      onChange={() => toggleColumn(col.key)}
                    />
                    <span>{col.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-300">File name</p>
              <input
                className="input text-xs"
                value={fileBaseName}
                onChange={(e) => setFileBaseName(e.target.value)}
                placeholder="task-report"
              />
              <p className="text-[11px] text-slate-500">
                The file will be saved as{" "}
                <span className="text-slate-200">
                  {(fileBaseName || "task-report").replace(/[^\w\-]+/g, "_")}-YYYY-MM-DD.xlsx
                </span>
                .
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
            <button
              className="btn-primary w-full sm:w-auto"
              onClick={handleExport}
              disabled={tasks.length === 0}
            >
              Export to Excel
            </button>
            {tasks.length === 0 && (
              <p className="text-xs text-amber-400">
                You have no tasks yet. Create and track some tasks before exporting.
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="card space-y-3">
        <h3 className="text-sm font-semibold text-white">Export tips</h3>
        <ul className="space-y-2 text-[11px] text-slate-400">
          <li>
            • Use project and date filters together to create client-specific or sprint-specific
            reports.
          </li>
          <li>
            • Disable columns you do not need to keep your Excel file focused and easier to read.
          </li>
          <li>
            • Rename the file base to match your client or project for better organization.
          </li>
        </ul>
      </div>
    </div>
  );
};

