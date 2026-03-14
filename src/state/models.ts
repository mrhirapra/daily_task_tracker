export type ProjectStatus = "active" | "completed";

export interface Project {
  projectId: string;
  projectName: string;
  description: string;
  createdAt: string;
  status: ProjectStatus;
}

export type TaskStatus = "running" | "completed";

export interface Task {
  taskId: string;
  projectId: string;
  taskName: string;
  description: string;
  startTime: string | null;
  endTime: string | null;
  totalDuration: number;
  status: TaskStatus;
  createdAt: string;
  isDone?: boolean;
  /** When true, all time for this task counts as overtime (e.g. weekend work). */
  isOvertime?: boolean;
}

export interface Settings {
  theme?: "light" | "dark";
  /** Standard working hours per day; time beyond this per day is counted as overtime. Default 8. */
  standardHoursPerDay?: number;
  /** Weekdays that count as work days (0 = Sunday, 6 = Saturday). Default [1,2,3,4,5] = Mon–Fri. */
  workDays?: number[];
}

export interface StorageShape {
  projects: Project[];
  tasks: Task[];
  settings: Settings;
}

