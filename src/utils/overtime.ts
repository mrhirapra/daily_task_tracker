import {
  addSeconds,
  differenceInSeconds,
  endOfDay,
  format,
  parseISO,
  startOfDay,
  isWithinInterval
} from "date-fns";
import type { Task } from "../state/models";

const DEFAULT_STANDARD_HOURS_PER_DAY = 8;
const SECONDS_PER_HOUR = 3600;

export interface DaySegment {
  dayKey: string;
  taskId: string;
  seconds: number;
  isOvertimeTask: boolean;
}

export interface OvertimeSettings {
  standardHoursPerDay?: number;
  workDays?: number[];
}

/** Get standard seconds per day from settings. */
export function getStandardSecondsPerDay(settings: OvertimeSettings): number {
  const hours = settings?.standardHoursPerDay ?? DEFAULT_STANDARD_HOURS_PER_DAY;
  return Math.max(0, hours) * SECONDS_PER_HOUR;
}

/** Split a task's duration into per-day segments. Uses startTime and endTime (or asOf for running). */
export function getTaskSecondsByDay(
  task: Task,
  asOf: Date
): Array<{ dayKey: string; date: Date; seconds: number }> {
  if (!task.startTime) return [];
  const start = parseISO(task.startTime);
  const end = task.endTime ? parseISO(task.endTime) : asOf;
  if (end < start) return [];

  const segments: Array<{ dayKey: string; date: Date; seconds: number }> = [];
  let current = startOfDay(start);
  const endDay = startOfDay(end);

  while (current <= endDay) {
    const dayStart = current;
    const dayEnd = endOfDay(current);
    const overlapStart = start > dayStart ? start : dayStart;
    const overlapEnd = end < dayEnd ? end : dayEnd;
    const seconds = Math.max(0, differenceInSeconds(overlapEnd, overlapStart));
    if (seconds > 0) {
      segments.push({
        dayKey: format(dayStart, "yyyy-MM-dd"),
        date: dayStart,
        seconds
      });
    }
    current = addSeconds(dayEnd, 1);
  }

  return segments;
}

/** Build all segments for tasks within a period. */
export function getSegmentsInRange(
  tasks: Task[],
  periodStart: Date,
  periodEnd: Date,
  asOf: Date
): DaySegment[] {
  const segments: DaySegment[] = [];
  for (const task of tasks) {
    const byDay = getTaskSecondsByDay(task, asOf);
    for (const { dayKey, seconds } of byDay) {
      const date = parseISO(dayKey);
      if (!isWithinInterval(date, { start: periodStart, end: periodEnd })) continue;
      segments.push({
        dayKey,
        taskId: task.taskId,
        seconds,
        isOvertimeTask: task.isOvertime === true
      });
    }
  }
  return segments;
}

export interface DayOvertimeRow {
  dayKey: string;
  date: Date;
  regularSeconds: number;
  overtimeSeconds: number;
  totalSeconds: number;
}

export interface OvertimeResult {
  byDay: DayOvertimeRow[];
  totalRegularSeconds: number;
  totalOvertimeSeconds: number;
  totalSeconds: number;
  /** Per-task breakdown (regular vs overtime) in the period. */
  byTask: Record<string, { regularSeconds: number; overtimeSeconds: number }>;
}

/**
 * Compute regular vs overtime for a period. Uses per-day cap: each day,
 * first standardHoursPerDay count as regular, the rest as overtime.
 * Tasks marked isOvertime have their time counted entirely as overtime.
 */
export function computeOvertime(
  tasks: Task[],
  settings: OvertimeSettings,
  periodStart: Date,
  periodEnd: Date,
  asOf: Date
): OvertimeResult {
  const standardPerDay = getStandardSecondsPerDay(settings);
  const segments = getSegmentsInRange(tasks, periodStart, periodEnd, asOf);

  const dayMap = new Map<
    string,
    { regular: number; overtime: number; taskAllocs: Array<{ taskId: string; regular: number; overtime: number; isOvertime: boolean }> }
  >();

  const byTask: Record<string, { regularSeconds: number; overtimeSeconds: number }> = {};

  const dayKeys = [...new Set(segments.map((s) => s.dayKey))].sort();
  for (const dayKey of dayKeys) {
    const daySegments = segments.filter((s) => s.dayKey === dayKey);
    let regularCapacity = standardPerDay;
    const overtimeSegments: Array<{ taskId: string; seconds: number }> = [];
    const regularSegments: Array<{ taskId: string; seconds: number }> = [];

    for (const seg of daySegments) {
      if (seg.isOvertimeTask) {
        overtimeSegments.push({ taskId: seg.taskId, seconds: seg.seconds });
      } else {
        const toRegular = Math.min(seg.seconds, regularCapacity);
        const toOvertime = seg.seconds - toRegular;
        if (toRegular > 0) regularSegments.push({ taskId: seg.taskId, seconds: toRegular });
        if (toOvertime > 0) overtimeSegments.push({ taskId: seg.taskId, seconds: toOvertime });
        regularCapacity -= toRegular;
      }
    }

    const dayRegular = regularSegments.reduce((s, x) => s + x.seconds, 0);
    const dayOvertime = overtimeSegments.reduce((s, x) => s + x.seconds, 0);

    dayMap.set(dayKey, {
      regular: dayRegular,
      overtime: dayOvertime,
      taskAllocs: [
        ...regularSegments.map((r) => ({ taskId: r.taskId, regular: r.seconds, overtime: 0, isOvertime: false })),
        ...overtimeSegments.map((o) => ({ taskId: o.taskId, regular: 0, overtime: o.seconds, isOvertime: true }))
      ]
    });

    for (const r of regularSegments) {
      if (!byTask[r.taskId]) byTask[r.taskId] = { regularSeconds: 0, overtimeSeconds: 0 };
      byTask[r.taskId].regularSeconds += r.seconds;
    }
    for (const o of overtimeSegments) {
      if (!byTask[o.taskId]) byTask[o.taskId] = { regularSeconds: 0, overtimeSeconds: 0 };
      byTask[o.taskId].overtimeSeconds += o.seconds;
    }
  }

  let totalRegular = 0;
  let totalOvertime = 0;
  const byDay: DayOvertimeRow[] = dayKeys.map((dayKey) => {
    const row = dayMap.get(dayKey)!;
    totalRegular += row.regular;
    totalOvertime += row.overtime;
    return {
      dayKey,
      date: parseISO(dayKey),
      regularSeconds: row.regular,
      overtimeSeconds: row.overtime,
      totalSeconds: row.regular + row.overtime
    };
  });

  return {
    byDay,
    totalRegularSeconds: totalRegular,
    totalOvertimeSeconds: totalOvertime,
    totalSeconds: totalRegular + totalOvertime,
    byTask
  };
}
