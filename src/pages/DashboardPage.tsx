import React from "react";
import { useAppStore, formatDuration } from "../state/appStore";
import {
  differenceInSeconds,
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  endOfQuarter,
  endOfYear,
  format,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
  subDays
} from "date-fns";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { computeOvertime } from "../utils/overtime";

type ConfirmAction =
  | {
      type: "stop" | "delete";
      taskId: string;
      taskName: string;
    }
  | null;

export const DashboardPage: React.FC = () => {
  const { tasks, projects, settings, activeTaskId, stopTask, deleteTask } = useAppStore();
  const [now, setNow] = React.useState<Date>(new Date());
  const [confirmAction, setConfirmAction] = React.useState<ConfirmAction>(null);
  const [period, setPeriod] = React.useState<"day" | "week" | "month" | "quarter" | "year">(
    "day"
  );

  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const today = startOfDay(new Date());

  const periodRange = React.useMemo(() => {
    switch (period) {
      case "day": {
        return {
          label: "Today",
          start: startOfDay(today),
          end: endOfDay(today)
        };
      }
      case "week": {
        const start = startOfWeek(today, { weekStartsOn: 1 });
        return {
          label: "This week",
          start,
          end: endOfDay(subDays(startOfWeek(today, { weekStartsOn: 1 }), -6))
        };
      }
      case "month": {
        return {
          label: "This month",
          start: startOfMonth(today),
          end: endOfMonth(today)
        };
      }
      case "quarter": {
        return {
          label: "This quarter",
          start: startOfQuarter(today),
          end: endOfQuarter(today)
        };
      }
      case "year":
      default: {
        return {
          label: "This year",
          start: startOfYear(today),
          end: endOfYear(today)
        };
      }
    }
  }, [period, today]);

  const tasksInRange = tasks.filter((t) => {
    if (!t.startTime) return false;
    const startTime = parseISO(t.startTime);
    return isWithinInterval(startTime, { start: periodRange.start, end: periodRange.end });
  });

  const overtimeResult = React.useMemo(
    () =>
      computeOvertime(
        tasksInRange,
        settings ?? {},
        periodRange.start,
        periodRange.end,
        now
      ),
    [tasksInRange, settings, periodRange.start, periodRange.end, now]
  );

  const totalSecondsInPeriod = tasksInRange.reduce((sum, t) => {
    const isRunningInRange = t.status === "running" && t.startTime;
    let total = t.totalDuration;
    if (isRunningInRange && t.startTime) {
      total += differenceInSeconds(now, parseISO(t.startTime));
    }
    return sum + total;
  }, 0);

  const completedInPeriod = tasksInRange.filter((t) => t.status === "completed").length;
  const runningInPeriod = tasksInRange.filter((t) => t.status === "running").length;

  const activeTask = tasks.find((t) => t.taskId === activeTaskId);

  const days = eachDayOfInterval({
    start: startOfDay(periodRange.start),
    end: startOfDay(periodRange.end)
  });

  const dailySeries = days.map((day) => {
    const tasksForDay = tasksInRange.filter((t) =>
      t.startTime ? isSameDay(parseISO(t.startTime), day) : false
    );
    const seconds = tasksForDay.reduce((sum, t) => {
      let total = t.totalDuration;
      const isRunning = t.status === "running" && t.startTime;
      if (isRunning && t.startTime) {
        total += differenceInSeconds(now, parseISO(t.startTime));
      }
      return sum + total;
    }, 0);

    const completedCount = tasksForDay.filter((t) => t.status === "completed").length;
    const runningCount = tasksForDay.filter((t) => t.status === "running").length;

    return {
      day: format(day, period === "day" ? "dd MMM" : "dd MMM"),
      hours: +(seconds / 3600).toFixed(2),
      completedCount,
      runningCount
    };
  });

  const recentCompleted = tasks
    .filter((t) => t.status === "completed")
    .sort((a, b) => (b.endTime ?? "").localeCompare(a.endTime ?? ""))
    .slice(0, 5)
    .map((t) => ({
      ...t,
      projectName: projects.find((p) => p.projectId === t.projectId)?.projectName ?? "Unknown"
    }));

  const runningTasks = tasks
    .filter((t) => t.status === "running")
    .map((t) => {
      let seconds = t.totalDuration;
      if (t.startTime) {
        seconds += differenceInSeconds(now, parseISO(t.startTime));
      }
      return {
        ...t,
        projectName: projects.find((p) => p.projectId === t.projectId)?.projectName ?? "Unknown",
        effectiveSeconds: seconds
      };
    });

  const projectAnalytics = React.useMemo(() => {
    const byProject = tasksInRange.reduce<
      Record<
        string,
        {
          projectId: string;
          projectName: string;
          totalSeconds: number;
          regularSeconds: number;
          overtimeSeconds: number;
          taskCount: number;
          completedCount: number;
        }
      >
    >((acc, t) => {
      const projectName =
        projects.find((p) => p.projectId === t.projectId)?.projectName ?? "Unknown project";
      const key = t.projectId || projectName;
      if (!acc[key]) {
        acc[key] = {
          projectId: t.projectId,
          projectName,
          totalSeconds: 0,
          regularSeconds: 0,
          overtimeSeconds: 0,
          taskCount: 0,
          completedCount: 0
        };
      }
      let total = t.totalDuration;
      const isRunning = t.status === "running" && t.startTime;
      if (isRunning && t.startTime) {
        total += differenceInSeconds(now, parseISO(t.startTime));
      }
      const breakdown = overtimeResult.byTask[t.taskId] ?? { regularSeconds: 0, overtimeSeconds: 0 };
      acc[key].totalSeconds += total;
      acc[key].regularSeconds += breakdown.regularSeconds;
      acc[key].overtimeSeconds += breakdown.overtimeSeconds;
      acc[key].taskCount += 1;
      if (t.status === "completed") acc[key].completedCount += 1;
      return acc;
    }, {});
    return Object.values(byProject).sort((a, b) => b.totalSeconds - a.totalSeconds);
  }, [tasksInRange, projects, now, overtimeResult.byTask]);

  const taskAnalytics = React.useMemo(
    () =>
      tasksInRange
        .map((t) => {
          let total = t.totalDuration;
          const isRunning = t.status === "running" && t.startTime;
          if (isRunning && t.startTime) {
            total += differenceInSeconds(now, parseISO(t.startTime));
          }
          const breakdown = overtimeResult.byTask[t.taskId] ?? { regularSeconds: 0, overtimeSeconds: 0 };
          return {
            ...t,
            projectName:
              projects.find((p) => p.projectId === t.projectId)?.projectName ?? "Unknown project",
            effectiveSeconds: total,
            regularSeconds: breakdown.regularSeconds,
            overtimeSeconds: breakdown.overtimeSeconds
          };
        })
        .sort((a, b) => b.effectiveSeconds - a.effectiveSeconds),
    [tasksInRange, projects, now, overtimeResult.byTask]
  );

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h2 className="text-lg font-semibold text-white">Dashboard</h2>
          <p className="text-xs text-slate-400 mt-1">
            Advanced analytics for your time and productivity.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Period:</span>
          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5">
            {[
              { id: "day", label: "Day" },
              { id: "week", label: "Week" },
              { id: "month", label: "Month" },
              { id: "quarter", label: "Quarter" },
              { id: "year", label: "Year" }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  period === opt.id
                    ? "bg-primary-600 text-white"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
                onClick={() =>
                  setPeriod(opt.id as "day" | "week" | "month" | "quarter" | "year")
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card">
          <h3 className="text-xs font-semibold text-slate-400 mb-1">
            Hours in {periodRange.label}
          </h3>
          <p className="text-2xl font-semibold text-white">
            {formatDuration(totalSecondsInPeriod)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Across {days.length} day{days.length !== 1 ? "s" : ""} in this period.
          </p>
        </div>
        <div className="card">
          <h3 className="text-xs font-semibold text-slate-400 mb-1">Regular time</h3>
          <p className="text-2xl font-semibold text-emerald-400">
            {formatDuration(overtimeResult.totalRegularSeconds)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Within standard day length.
          </p>
        </div>
        <div className="card">
          <h3 className="text-xs font-semibold text-slate-400 mb-1">Overtime</h3>
          <p className="text-2xl font-semibold text-amber-400">
            {formatDuration(overtimeResult.totalOvertimeSeconds)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Beyond standard hours or marked OT.
          </p>
        </div>
        <div className="card">
          <h3 className="text-xs font-semibold text-slate-400 mb-1">
            Tasks Completed ({periodRange.label})
          </h3>
          <p className="text-2xl font-semibold text-white">{completedInPeriod}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            Average{" "}
            {days.length > 0 ? (completedInPeriod / days.length).toFixed(1) : "0.0"} task/day.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card">
          <h3 className="text-xs font-semibold text-slate-400 mb-1">Active Task</h3>
          {activeTask ? (
            <div>
              <p className="text-sm font-semibold text-white">{activeTask.taskName}</p>
              <p className="text-xs text-slate-400 mt-1">
                Project:{" "}
                {projects.find((p) => p.projectId === activeTask.projectId)?.projectName ??
                  "Unknown"}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">No active task.</p>
          )}
        </div>
        <div className="card h-[280px]">
          <h3 className="text-sm font-semibold text-white mb-3">
            Regular vs overtime by day ({periodRange.label})
          </h3>
          {overtimeResult.byDay.length === 0 ? (
            <p className="text-xs text-slate-500">No tracked time in this period.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={overtimeResult.byDay.map((d) => ({
                  day: format(d.date, period === "day" ? "HH:mm" : "dd MMM"),
                  regular: +(d.regularSeconds / 3600).toFixed(2),
                  overtime: +(d.overtimeSeconds / 3600).toFixed(2)
                }))}
                margin={{ top: 8, right: 16, bottom: 16, left: 40 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" stroke="#64748b" />
                <YAxis stroke="#64748b" tickFormatter={(v) => `${v}h`} width={40} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#020617",
                    borderColor: "#1e293b",
                    fontSize: 12
                  }}
                  formatter={(value: number) => [`${value} h`, ""]}
                  labelFormatter={(label) => `Day: ${label}`}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="regular" name="Regular" stackId="a" fill="#22c55e" radius={[0, 0, 0, 0]} />
                <Bar dataKey="overtime" name="Overtime" stackId="a" fill="#eab308" radius={[0, 0, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {runningTasks.length > 0 && (
        <div className="card">
          <h3 className="text-sm font-semibold text-white mb-3">Running Tasks</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Task</th>
                <th>Duration</th>
                <th className="w-32 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {runningTasks.map((t) => (
                <tr key={t.taskId}>
                  <td className="text-xs text-slate-400">{t.projectName}</td>
                  <td className="font-medium text-sm">{t.taskName}</td>
                  <td className="text-xs">{formatDuration(t.effectiveSeconds)}</td>
                  <td className="text-right">
                    <div className="inline-flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2">
                      <button
                        className="btn-secondary text-xs px-3 py-1"
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            type: "stop",
                            taskId: t.taskId,
                            taskName: t.taskName
                          })
                        }
                      >
                        Stop
                      </button>
                      <button
                        className="btn-secondary text-xs text-red-400 hover:text-red-300 px-3 py-1"
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            type: "delete",
                            taskId: t.taskId,
                            taskName: t.taskName
                          })
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card h-[380px]">
          <h3 className="text-sm font-semibold text-white mb-3">
            Time & completions by day ({periodRange.label})
          </h3>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={dailySeries}
              margin={{ top: 10, right: 24, bottom: 24, left: 40 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="day" stroke="#64748b" />
              <YAxis yAxisId="left" stroke="#64748b" tickFormatter={(v) => `${v}h`} width={48} />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#94a3b8"
                tickFormatter={(v) => `${v}`}
                width={32}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#020617",
                  borderColor: "#1e293b",
                  fontSize: 12
                }}
                formatter={(value, name) => {
                  if (name === "hours") return [`${value} h`, "Hours"];
                  if (name === "completedCount") return [value as number, "Completed tasks"];
                  if (name === "runningCount") return [value as number, "Running tasks"];
                  return [value, name];
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: 11 }}
                formatter={(value) => {
                  if (value === "hours") return "Hours worked";
                  if (value === "completedCount") return "Completed tasks";
                  if (value === "runningCount") return "Running tasks";
                  return value;
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="hours"
                name="hours"
                fill="#3b82f6"
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="completedCount"
                name="completedCount"
                stroke="#22c55e"
                strokeWidth={2}
                dot={{ r: 3 }}
                activeDot={{ r: 4 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="runningCount"
                name="runningCount"
                stroke="#eab308"
                strokeWidth={1.5}
                dot={{ r: 2 }}
                activeDot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold text-white mb-3">Most Active Projects</h3>
          {tasksInRange.length === 0 ? (
            <p className="text-xs text-slate-500">
              No tracked time in this period. Start a task to see project analytics.
            </p>
          ) : (
            <div className="space-y-2">
              {Object.values(
                tasksInRange.reduce<Record<string, { projectName: string; seconds: number }>>(
                  (acc, t) => {
                    const projectName =
                      projects.find((p) => p.projectId === t.projectId)?.projectName ??
                      "Unknown project";
                    const key = t.projectId || projectName;
                    if (!acc[key]) {
                      acc[key] = { projectName, seconds: 0 };
                    }
                    let total = t.totalDuration;
                    const isRunning = t.status === "running" && t.startTime;
                    if (isRunning && t.startTime) {
                      total += differenceInSeconds(now, parseISO(t.startTime));
                    }
                    acc[key].seconds += total;
                    return acc;
                  },
                  {}
                )
              )
                .sort((a, b) => b.seconds - a.seconds)
                .slice(0, 5)
                .map((item) => {
                  const hours = item.seconds / 3600;
                  const percentage =
                    totalSecondsInPeriod > 0
                      ? Math.round((item.seconds / totalSecondsInPeriod) * 100)
                      : 0;
                  return (
                    <div key={item.projectName} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-100">{item.projectName}</span>
                        <span className="text-slate-400">
                          {hours.toFixed(1)}h · {percentage}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-primary-600"
                          style={{ width: `${Math.min(100, percentage)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold text-white mb-3">Recent Completed Tasks</h3>
          {recentCompleted.length === 0 ? (
            <p className="text-xs text-slate-500">No completed tasks yet.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Task</th>
                  <th>Duration</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recentCompleted.map((t) => (
                  <tr key={t.taskId}>
                    <td className="text-xs text-slate-400">{t.projectName}</td>
                    <td className="font-medium text-sm">{t.taskName}</td>
                    <td className="text-xs">{formatDuration(t.totalDuration)}</td>
                    <td className="text-xs text-slate-400">
                      {t.endTime ? format(parseISO(t.endTime), "yyyy-MM-dd") : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-sm font-semibold text-white mb-3">
            Project performance ({periodRange.label})
          </h3>
          {projectAnalytics.length === 0 ? (
            <p className="text-xs text-slate-500">
              No activity for this period. Track some time to see project analytics.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table min-w-[640px]">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Total time</th>
                    <th>Regular</th>
                    <th>Overtime</th>
                    <th>Tasks</th>
                    <th>Completion</th>
                  </tr>
                </thead>
                <tbody>
                  {projectAnalytics.slice(0, 8).map((p) => {
                    const avgSeconds = p.totalSeconds / (p.taskCount || 1);
                    const completionRate =
                      p.taskCount > 0 ? Math.round((p.completedCount / p.taskCount) * 100) : 0;
                    return (
                      <tr key={p.projectId || p.projectName}>
                        <td className="font-medium text-sm">{p.projectName}</td>
                        <td className="text-xs">{formatDuration(p.totalSeconds)}</td>
                        <td className="text-xs text-emerald-400">{formatDuration(p.regularSeconds)}</td>
                        <td className="text-xs text-amber-400">{formatDuration(p.overtimeSeconds)}</td>
                        <td className="text-xs">
                          {p.taskCount} task{p.taskCount !== 1 ? "s" : ""}{" "}
                          <span className="text-slate-500">
                            (avg {formatDuration(Math.floor(avgSeconds))})
                          </span>
                        </td>
                        <td className="text-xs">
                          <span className="font-medium">{completionRate}%</span>{" "}
                          <span className="text-slate-500">
                            ({p.completedCount}/{p.taskCount})
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="text-sm font-semibold text-white mb-3">
            Top tasks by time ({periodRange.label})
          </h3>
          {taskAnalytics.length === 0 ? (
            <p className="text-xs text-slate-500">
              No activity for this period. Track some time to see task analytics.
            </p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Project</th>
                  <th>Total time</th>
                  <th>Regular</th>
                  <th>Overtime</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {taskAnalytics.slice(0, 8).map((t) => (
                  <tr key={t.taskId}>
                    <td className="font-medium text-sm">{t.taskName}</td>
                    <td className="text-xs text-slate-400">{t.projectName}</td>
                    <td className="text-xs">{formatDuration(t.effectiveSeconds)}</td>
                    <td className="text-xs text-emerald-400">{formatDuration(t.regularSeconds)}</td>
                    <td className="text-xs text-amber-400">{formatDuration(t.overtimeSeconds)}</td>
                    <td className="text-xs">
                      {t.status === "running" ? (
                        <span className="text-emerald-400">Running</span>
                      ) : (
                        <span className="text-slate-400">Completed</span>
                      )}
                    </td>
                  </tr>
                ))}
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
                  confirmAction.type === "delete"
                    ? "bg-red-500/20 text-red-400"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                !
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  {confirmAction.type === "stop" ? "Stop this task?" : "Delete this task?"}
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  {confirmAction.type === "stop"
                    ? "The timer will stop and the current duration will be saved."
                    : "This will permanently remove the task and its tracked time."}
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
                className={`btn-primary text-xs ${
                  confirmAction.type === "delete" ? "bg-red-600 hover:bg-red-500" : ""
                }`}
                type="button"
                onClick={async () => {
                  if (!confirmAction) return;
                  if (confirmAction.type === "stop") {
                    await stopTask(confirmAction.taskId);
                  } else {
                    await deleteTask(confirmAction.taskId);
                  }
                  setConfirmAction(null);
                }}
              >
                {confirmAction.type === "stop" ? "Yes, stop task" : "Yes, delete task"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

