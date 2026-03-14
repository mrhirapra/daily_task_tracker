import React from "react";
import { useAppStore, formatDuration } from "../state/appStore";
import { format, isAfter, isBefore, isWithinInterval, parseISO } from "date-fns";

type ModalState =
  | {
    type: "view";
    taskId: string;
  }
  | {
    type: "delete";
    taskId: string;
  }
  | null;

export const HistoryPage: React.FC = () => {
  const { tasks, projects, deleteTask } = useAppStore();
  const [query, setQuery] = React.useState("");
  const [projectFilter, setProjectFilter] = React.useState<string>("");
  const [statusFilter, setStatusFilter] = React.useState<string>("");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [modal, setModal] = React.useState<ModalState>(null);

  const filtered = tasks
    .filter((t) => {
      if (fromDate || toDate) {
        if (!t.startTime) return false;
        const date = parseISO(t.startTime);
        const start = fromDate ? parseISO(fromDate) : undefined;
        const end = toDate ? parseISO(toDate) : undefined;
        if (start && end) {
          if (!isWithinInterval(date, { start, end })) return false;
        } else if (start && !isAfter(date, start) && !isWithinInterval(date, { start, end: start })) {
          return false;
        } else if (end && !isBefore(date, end) && !isWithinInterval(date, { start: end, end })) {
          return false;
        }
      }
      if (projectFilter && t.projectId !== projectFilter) return false;
      if (statusFilter && t.status !== statusFilter) return false;

      if (query.trim()) {
        const projectName =
          projects.find((p) => p.projectId === t.projectId)?.projectName ?? "";
        const haystack = `${t.taskName} ${projectName} ${t.description}`.toLowerCase();
        if (!haystack.includes(query.toLowerCase())) return false;
      }
      return true;
    })
    .map((t) => ({
      ...t,
      projectName: projects.find((p) => p.projectId === t.projectId)?.projectName ?? "Unknown"
    }))
    .sort((a, b) => (b.startTime ?? "").localeCompare(a.startTime ?? ""));

  const selectedTask =
    modal && "taskId" in modal
      ? filtered.find((t) => t.taskId === modal.taskId) ?? null
      : null;

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h2 className="text-lg font-semibold text-white">Task History</h2>
          <p className="text-xs text-slate-400 mt-1">
            Browse completed tasks with powerful filters and instant search.
          </p>
        </div>
      </div>

      <div className="card space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="label">Search</label>
            <input
              className="input"
              placeholder="Task, project, description"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Project</label>
            <select
              className="select"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
            >
              <option value="">All projects</option>
              {projects.map((p) => (
                <option key={p.projectId} value={p.projectId}>
                  {p.projectName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select
              className="select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">From</label>
              <input
                type="date"
                className="input"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>
            <div>
              <label className="label">To</label>
              <input
                type="date"
                className="input"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="text-sm font-semibold text-white mb-3">History</h3>
        {filtered.length === 0 ? (
          <p className="text-xs text-slate-500">No tasks match your filters.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Task</th>
                <th>Start Time</th>
                <th>End Time</th>
                <th>Duration</th>
                <th>Overtime</th>
                <th>Status</th>
                <th className="w-32 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr
                  key={t.taskId}
                  className="cursor-pointer hover:bg-slate-900/60"
                  onClick={() => setModal({ type: "view", taskId: t.taskId })}
                >
                  <td className="text-xs text-slate-400">{t.projectName}</td>
                  <td className="font-medium text-sm">{t.taskName}</td>
                  <td className="text-xs text-slate-400">
                    {t.startTime ? format(parseISO(t.startTime), "yyyy-MM-dd HH:mm") : "-"}
                  </td>
                  <td className="text-xs text-slate-400">
                    {t.endTime ? format(parseISO(t.endTime), "yyyy-MM-dd HH:mm") : "-"}
                  </td>
                  <td className="text-xs">{formatDuration(t.totalDuration)}</td>
                  <td className="text-xs">
                    {t.isOvertime ? (
                      <span className="rounded px-2 py-0.5 text-[11px] font-medium bg-amber-500/20 text-amber-400">
                        OT
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="text-xs">
                    {t.status === "running" ? (
                      <span className="text-emerald-400">Running</span>
                    ) : (
                      <span className="text-slate-400">Completed</span>
                    )}
                  </td>
                  <td className="text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-2 text-xs">
                      <button
                        className="btn-secondary px-2 py-1 text-xs bg-red-600 hover:bg-red-500 text-white"
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setModal({ type: "delete", taskId: t.taskId });
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal && selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95">
          <div className="card max-w-lg w-full mx-4">
            {modal.type === "view" ? (
              <>
                <h3 className="text-sm font-semibold text-white mb-2">Task details</h3>
                <div className="space-y-2 text-xs text-slate-300">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Project</span>
                    <span className="font-medium text-right">
                      {projects.find((p) => p.projectId === selectedTask.projectId)?.projectName ??
                        selectedTask.projectName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Task</span>
                    <span className="font-medium text-right">{selectedTask.taskName}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Status</span>
                    <span className="text-right">
                      {selectedTask.status === "running" ? (
                        <span className="text-emerald-400">Running</span>
                      ) : (
                        <span className="text-slate-300">Completed</span>
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Start time</span>
                    <span className="text-right">
                      {selectedTask.startTime
                        ? format(parseISO(selectedTask.startTime), "yyyy-MM-dd HH:mm")
                        : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">End time</span>
                    <span className="text-right">
                      {selectedTask.endTime
                        ? format(parseISO(selectedTask.endTime), "yyyy-MM-dd HH:mm")
                        : "-"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Duration</span>
                    <span className="text-right">{formatDuration(selectedTask.totalDuration)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-400">Overtime</span>
                    <span className="text-right">
                      {selectedTask.isOvertime ? (
                        <span className="text-amber-400 font-medium">Yes</span>
                      ) : (
                        <span className="text-slate-400">No</span>
                      )}
                    </span>
                  </div>
                  {selectedTask.description && (
                    <div className="pt-2 border-t border-slate-800 mt-2">
                      <p className="text-slate-400 mb-1">Description</p>
                      <p className="text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
                        {selectedTask.description}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button
                    className="btn-secondary text-xs"
                    type="button"
                    onClick={() => setModal(null)}
                  >
                    Close
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start gap-3 mb-3">
                  <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-red-500/20 text-red-400 text-sm font-semibold">
                    !
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">Delete this task?</h3>
                    <p className="mt-1 text-sm text-slate-300">
                      This will permanently remove this task and its tracked time from your history.
                      This action cannot be undone.
                    </p>
                    <p className="mt-2 text-sm">
                      <span className="text-slate-400">Task:</span>{" "}
                      <span className="font-semibold text-white">{selectedTask.taskName}</span>
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button
                    className="btn-secondary text-xs"
                    type="button"
                    onClick={() => setModal(null)}
                  >
                    Cancel
                  </button>
                  <button
                    className="btn-primary text-xs bg-red-600 hover:bg-red-500"
                    type="button"
                    onClick={async () => {
                      await deleteTask(selectedTask.taskId);
                      setModal(null);
                    }}
                  >
                    Yes, delete task
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

