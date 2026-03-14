import React from "react";
import { differenceInSeconds, parseISO } from "date-fns";
import { useAppStore, formatDuration } from "../state/appStore";

type ConfirmAction =
  | {
      type: "stop" | "done";
      taskId: string;
      taskName: string;
    }
  | null;

export const TasksPage: React.FC = () => {
  const { projects, tasks, createTask, updateTask, startTask, stopTask, markTaskDone, activeTaskId } =
    useAppStore();
  const [projectId, setProjectId] = React.useState<string>("");
  const [taskName, setTaskName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isOvertime, setIsOvertime] = React.useState(false);
  const [now, setNow] = React.useState<Date>(new Date());
  const [confirmAction, setConfirmAction] = React.useState<ConfirmAction>(null);

  React.useEffect(() => {
    if (!projectId && projects[0]) {
      setProjectId(projects[0].projectId);
    }
  }, [projectId, projects]);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskName.trim() || !projectId) return;
    await createTask({
      projectId,
      taskName: taskName.trim(),
      description: description.trim(),
      isOvertime
    });
    setTaskName("");
    setDescription("");
    setIsOvertime(false);
  };

  const tasksWithProject = tasks
    .filter((t) => !t.isDone)
    .map((t) => ({
      ...t,
      projectName: projects.find((p) => p.projectId === t.projectId)?.projectName ?? "Unknown"
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h2 className="text-lg font-semibold text-white">Tasks</h2>
          <p className="text-xs text-slate-400 mt-1">
            Create tasks under projects and track time.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreate} className="card space-y-4 lg:col-span-1">
          <h3 className="text-sm font-semibold text-white">Create Task</h3>
          <div>
            <label className="label">Project *</label>
            <select
              className="select"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              <option value="">Select project</option>
              {projects.map((p) => (
                <option key={p.projectId} value={p.projectId}>
                  {p.projectName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Task Name *</label>
            <input
              className="input"
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              placeholder="e.g. Implement authentication API"
            />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input min-h-[80px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description for this task"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              className="accent-primary-500"
              checked={isOvertime}
              onChange={(e) => setIsOvertime(e.target.checked)}
            />
            <span>Count as overtime</span>
          </label>
          <button type="submit" className="btn-primary w-full">
            Save Task
          </button>
        </form>

        <div className="card lg:col-span-2">
          <h3 className="text-sm font-semibold text-white mb-3">All Tasks</h3>
          {tasksWithProject.length === 0 ? (
            <p className="text-xs text-slate-400">
              No tasks yet. Create a task to start tracking time.
            </p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Project</th>
                  <th>Status</th>
                  <th>Duration</th>
                  <th>Overtime</th>
                  <th className="w-40 text-right"></th>
                </tr>
              </thead>
              <tbody>
                {tasksWithProject.map((t) => {
                  const isRunning = t.status === "running" && t.startTime;
                  let effectiveSeconds = t.totalDuration;
                  if (isRunning && t.startTime) {
                    effectiveSeconds =
                      t.totalDuration + differenceInSeconds(now, parseISO(t.startTime));
                  }

                  return (
                    <tr key={t.taskId}>
                      <td className="font-medium">{t.taskName}</td>
                      <td className="text-xs text-slate-400">{t.projectName}</td>
                      <td className="text-xs">
                        {t.status === "running" ? (
                          <span className="text-emerald-400">Running</span>
                        ) : (
                          <span className="text-slate-400">Completed</span>
                        )}
                      </td>
                      <td className="text-xs">{formatDuration(effectiveSeconds)}</td>
                      <td className="text-xs">
                        <button
                          type="button"
                          onClick={() => updateTask(t.taskId, { isOvertime: !t.isOvertime })}
                          className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                            t.isOvertime
                              ? "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30"
                              : "bg-slate-700/50 text-slate-400 hover:bg-slate-600/50"
                          }`}
                          title={t.isOvertime ? "Click to mark as regular" : "Click to mark as overtime"}
                        >
                          {t.isOvertime ? "OT" : "Reg"}
                        </button>
                      </td>
                      <td className="text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          {t.status === "running" ? (
                            <button
                              className="btn-secondary text-xs"
                              onClick={() =>
                                setConfirmAction({
                                  type: "stop",
                                  taskId: t.taskId,
                                  taskName: t.taskName
                                })
                              }
                            >
                              ■ Stop
                            </button>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                className="btn-secondary text-xs"
                                onClick={() => startTask(t.taskId)}
                                disabled={!!activeTaskId && activeTaskId !== t.taskId}
                              >
                                ▶
                              </button>
                              <button
                                className="btn-secondary text-xs"
                                onClick={() =>
                                  setConfirmAction({
                                    type: "done",
                                    taskId: t.taskId,
                                    taskName: t.taskName
                                  })
                                }
                              >
                                ✓
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95">
          <div className="card max-w-md w-full mx-4">
            <div className="flex items-start gap-3 mb-3">
              <div
                className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                  confirmAction.type === "done"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                !
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  {confirmAction.type === "stop" ? "Stop this task?" : "Mark task as done?"}
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  {confirmAction.type === "stop"
                    ? "The timer will stop and the current duration will be saved."
                    : "This task will be marked as done and removed from this list. It will still appear in your history."}
                </p>
                <p className="mt-2 text-sm">
                  <span className="text-slate-400">Task:</span>{" "}
                  <span className="font-semibold text-white">{confirmAction.taskName}</span>
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4">
              <button
                className="btn-secondary text-xs"
                type="button"
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
              <button
                className="btn-primary text-xs"
                type="button"
                onClick={async () => {
                  if (!confirmAction) return;
                  if (confirmAction.type === "stop") {
                    await stopTask(confirmAction.taskId);
                  } else {
                    await markTaskDone(confirmAction.taskId);
                  }
                  setConfirmAction(null);
                }}
              >
                {confirmAction.type === "stop" ? "Yes, stop task" : "Yes, mark as done"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

