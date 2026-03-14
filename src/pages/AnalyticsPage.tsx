import React from "react";
import { useAppStore, formatDuration } from "../state/appStore";
import {
  differenceInSeconds,
  endOfWeek,
  format,
  isWithinInterval,
  parseISO,
  startOfWeek,
  subWeeks
} from "date-fns";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { computeOvertime } from "../utils/overtime";

const WEEKS_TO_SHOW = 12;
const WEEK_STARTS_ON = 1; // Monday

export const AnalyticsPage: React.FC = () => {
  const { tasks, settings } = useAppStore();
  const [now] = React.useState(() => new Date());

  const weekRanges = React.useMemo(() => {
    const end = endOfWeek(now, { weekStartsOn: WEEK_STARTS_ON });
    return Array.from({ length: WEEKS_TO_SHOW }, (_, i) => {
      const weekEnd = subWeeks(end, i);
      const weekStart = startOfWeek(weekEnd, { weekStartsOn: WEEK_STARTS_ON });
      return {
        label: `W${format(weekStart, "ww")} ${format(weekStart, "MMM d")}`,
        start: weekStart,
        end: weekEnd,
        key: format(weekStart, "yyyy-MM-dd")
      };
    }).reverse();
  }, [now]);

  const weeklyData = React.useMemo(() => {
    return weekRanges.map((range) => {
      const tasksInRange = tasks.filter((t) => {
        if (!t.startTime) return false;
        return isWithinInterval(parseISO(t.startTime), { start: range.start, end: range.end });
      });
      const result = computeOvertime(
        tasksInRange,
        settings ?? {},
        range.start,
        range.end,
        now
      );
      const totalHours = result.totalSeconds / 3600;
      const regularHours = result.totalRegularSeconds / 3600;
      const overtimeHours = result.totalOvertimeSeconds / 3600;
      return {
        ...range,
        totalHours: +(totalHours.toFixed(2)),
        regularHours: +(regularHours.toFixed(2)),
        overtimeHours: +(overtimeHours.toFixed(2)),
        totalSeconds: result.totalSeconds,
        regularSeconds: result.totalRegularSeconds,
        overtimeSeconds: result.totalOvertimeSeconds,
        taskCount: tasksInRange.length
      };
    });
  }, [tasks, settings, weekRanges, now]);

  const totals = React.useMemo(() => {
    let totalSeconds = 0;
    let regularSeconds = 0;
    let overtimeSeconds = 0;
    weeklyData.forEach((w) => {
      totalSeconds += w.totalSeconds;
      regularSeconds += w.regularSeconds;
      overtimeSeconds += w.overtimeSeconds;
    });
    return { totalSeconds, regularSeconds, overtimeSeconds };
  }, [weeklyData]);

  const avgPerWeek = React.useMemo(() => {
    if (weeklyData.length === 0) return { total: 0, regular: 0, overtime: 0 };
    return {
      total: totals.totalSeconds / weeklyData.length,
      regular: totals.regularSeconds / weeklyData.length,
      overtime: totals.overtimeSeconds / weeklyData.length
    };
  }, [weeklyData.length, totals]);

  const overtimeShare =
    totals.totalSeconds > 0
      ? Math.round((totals.overtimeSeconds / totals.totalSeconds) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h2 className="text-lg font-semibold text-white">Analytics</h2>
          <p className="text-xs text-slate-400 mt-1">
            Overtime trends, weekly comparison, and next-level insights.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card">
          <h3 className="text-xs font-semibold text-slate-400 mb-1">Total (last {WEEKS_TO_SHOW} weeks)</h3>
          <p className="text-2xl font-semibold text-white">{formatDuration(totals.totalSeconds)}</p>
          <p className="text-[11px] text-slate-500 mt-1">All tracked time.</p>
        </div>
        <div className="card">
          <h3 className="text-xs font-semibold text-slate-400 mb-1">Regular time</h3>
          <p className="text-2xl font-semibold text-emerald-400">
            {formatDuration(totals.regularSeconds)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Within standard hours.</p>
        </div>
        <div className="card">
          <h3 className="text-xs font-semibold text-slate-400 mb-1">Overtime</h3>
          <p className="text-2xl font-semibold text-amber-400">
            {formatDuration(totals.overtimeSeconds)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {overtimeShare}% of total in period.
          </p>
        </div>
        <div className="card">
          <h3 className="text-xs font-semibold text-slate-400 mb-1">Avg per week</h3>
          <p className="text-2xl font-semibold text-white">
            {formatDuration(Math.round(avgPerWeek.total))}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Regular: {formatDuration(Math.round(avgPerWeek.regular))} · OT:{" "}
            {formatDuration(Math.round(avgPerWeek.overtime))}
          </p>
        </div>
      </div>

      <div className="card">
        <h3 className="text-sm font-semibold text-white mb-3">
          Weekly breakdown (regular vs overtime)
        </h3>
        {weeklyData.every((w) => w.totalSeconds === 0) ? (
          <p className="text-xs text-slate-500">No data in the last {WEEKS_TO_SHOW} weeks.</p>
        ) : (
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weeklyData.map((w) => ({
                  week: w.label,
                  regular: w.regularHours,
                  overtime: w.overtimeHours
                }))}
                margin={{ top: 8, right: 16, bottom: 24, left: 40 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="week" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis stroke="#64748b" tickFormatter={(v) => `${v}h`} width={40} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#020617",
                    borderColor: "#1e293b",
                    fontSize: 12
                  }}
                  formatter={(value: number) => [`${value} h`, ""]}
                  labelFormatter={(label) => `Week: ${label}`}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="regular" name="Regular" stackId="a" fill="#22c55e" radius={[0, 0, 0, 0]} />
                <Bar dataKey="overtime" name="Overtime" stackId="a" fill="#eab308" radius={[0, 0, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="card">
        <h3 className="text-sm font-semibold text-white mb-3">Weekly table</h3>
        <div className="overflow-x-auto">
          <table className="table min-w-[520px]">
            <thead>
              <tr>
                <th>Week</th>
                <th>Total</th>
                <th>Regular</th>
                <th>Overtime</th>
                <th>Tasks</th>
              </tr>
            </thead>
            <tbody>
              {weeklyData.map((w) => (
                <tr key={w.key}>
                  <td className="text-xs font-medium text-slate-200">{w.label}</td>
                  <td className="text-xs">{formatDuration(w.totalSeconds)}</td>
                  <td className="text-xs text-emerald-400">{formatDuration(w.regularSeconds)}</td>
                  <td className="text-xs text-amber-400">{formatDuration(w.overtimeSeconds)}</td>
                  <td className="text-xs text-slate-400">{w.taskCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
