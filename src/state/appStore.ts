import { create } from "zustand";
import { persist } from "zustand/middleware";
import { nanoid } from "nanoid";
import { addSeconds, differenceInSeconds, parseISO } from "date-fns";
import type { Project, StorageShape, Task, TaskStatus } from "./models";
import { loadStorage, saveStorage } from "./storage";

interface AppState extends StorageShape {
  loading: boolean;
  initialized: boolean;
  activeTaskId: string | null;
  initFromDisk: () => Promise<void>;
  createProject: (data: { projectName: string; description: string }) => Promise<void>;
  updateProject: (projectId: string, updates: Partial<Project>) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  createTask: (data: {
    projectId: string;
    taskName: string;
    description?: string;
    isOvertime?: boolean;
  }) => Promise<void>;
  updateSettings: (updates: Partial<StorageShape["settings"]>) => Promise<void>;
  updateTask: (taskId: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  startTask: (taskId: string) => Promise<void>;
  stopTask: (taskId: string) => Promise<void>;
  markTaskDone: (taskId: string) => Promise<void>;
  restoreFromBackup: (storage: StorageShape) => Promise<void>;
}

const nowIso = () => new Date().toISOString();

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      projects: [],
      tasks: [],
      settings: {},
      loading: false,
      initialized: false,
      activeTaskId: null,
      initFromDisk: async () => {
        if (get().initialized) return;
        set({ loading: true });
        const storage = await loadStorage();
        set({
          ...storage,
          loading: false,
          initialized: true,
          activeTaskId: storage.tasks.find((t) => t.status === "running")?.taskId ?? null
        });
      },
      createProject: async ({ projectName, description }) => {
        const project: Project = {
          projectId: nanoid(),
          projectName,
          description,
          createdAt: nowIso(),
          status: "active"
        };
        const next: StorageShape = {
          ...get(),
          projects: [...get().projects, project]
        };
        set(next);
        await saveStorage(next);
      },
      updateProject: async (projectId, updates) => {
        const projects = get().projects.map((p) =>
          p.projectId === projectId ? { ...p, ...updates } : p
        );
        const next: StorageShape = { ...get(), projects };
        set(next);
        await saveStorage(next);
      },
      deleteProject: async (projectId) => {
        const projects = get().projects.filter((p) => p.projectId !== projectId);
        const tasks = get().tasks.filter((t) => t.projectId !== projectId);
        const next: StorageShape = { ...get(), projects, tasks };
        set(next);
        await saveStorage(next);
      },
      createTask: async ({ projectId, taskName, description, isOvertime }) => {
        const task: Task = {
          taskId: nanoid(),
          projectId,
          taskName,
          description: description ?? "",
          startTime: null,
          endTime: null,
          totalDuration: 0,
          status: "completed",
          createdAt: nowIso(),
          isDone: false,
          isOvertime: isOvertime ?? false
        };
        const next: StorageShape = {
          ...get(),
          tasks: [...get().tasks, task]
        };
        set(next);
        await saveStorage(next);
      },
      updateTask: async (taskId, updates) => {
        const tasks = get().tasks.map((t) =>
          t.taskId === taskId ? ({ ...t, ...updates } as Task) : t
        );
        const next: StorageShape = { ...get(), tasks };
        set(next);
        await saveStorage(next);
      },
      deleteTask: async (taskId) => {
        const tasks = get().tasks.filter((t) => t.taskId !== taskId);
        const activeTaskId = get().activeTaskId === taskId ? null : get().activeTaskId;
        const next: StorageShape = { ...get(), tasks };
        set({ ...next, activeTaskId });
        await saveStorage(next);
      },
      startTask: async (taskId) => {
        const state = get();
        const now = nowIso();
        const tasks = state.tasks.map((t) => {
          if (t.taskId === state.activeTaskId && t.status === "running" && t.startTime) {
            const endTime = now;
            const deltaSeconds = differenceInSeconds(
              parseISO(endTime),
              parseISO(t.startTime)
            );
            const totalDuration = t.totalDuration + deltaSeconds;
            return {
              ...t,
              endTime,
              totalDuration,
              status: "completed" as TaskStatus
            };
          }
          if (t.taskId === taskId) {
            return {
              ...t,
              startTime: now,
              endTime: null,
              status: "running" as TaskStatus
            };
          }
          return t;
        });
        const next: StorageShape = { ...state, tasks };
        set({ ...next, activeTaskId: taskId });
        await saveStorage(next);
      },
      stopTask: async (taskId) => {
        const state = get();
        const now = nowIso();
        const tasks = state.tasks.map((t) => {
          if (t.taskId === taskId && t.startTime) {
            const endTime = now;
            const deltaSeconds = differenceInSeconds(
              parseISO(endTime),
              parseISO(t.startTime)
            );
            const totalDuration = t.totalDuration + deltaSeconds;
            return {
              ...t,
              endTime,
              totalDuration,
              status: "completed" as TaskStatus
            };
          }
          return t;
        });
        const next: StorageShape = { ...state, tasks };
        set({ ...next, activeTaskId: null });
        await saveStorage(next);
      },
      markTaskDone: async (taskId) => {
        const state = get();
        const tasks = state.tasks.map((t) =>
          t.taskId === taskId
            ? ({
                ...t,
                isDone: true,
                status: "completed" as TaskStatus
              } as Task)
            : t
        );
        const next: StorageShape = { ...state, tasks };
        set(next);
        await saveStorage(next);
      },
      updateSettings: async (updates) => {
        const settings = { ...get().settings, ...updates };
        const next: StorageShape = { ...get(), settings };
        set(next);
        await saveStorage(next);
      },
      restoreFromBackup: async (storage) => {
        const normalized: StorageShape = {
          projects: storage.projects ?? [],
          tasks: storage.tasks ?? [],
          settings: {
            standardHoursPerDay: storage.settings?.standardHoursPerDay ?? 8,
            workDays: storage.settings?.workDays ?? [1, 2, 3, 4, 5],
            ...storage.settings
          }
        };
        const activeTaskId =
          normalized.tasks.find((t) => t.status === "running")?.taskId ?? null;
        set({
          ...normalized,
          loading: false,
          initialized: true,
          activeTaskId
        });
        await saveStorage(normalized);
      }
    }),
    {
      name: "daily-task-tracking-cache",
      partialize: (state) => ({
        projects: state.projects,
        tasks: state.tasks,
        settings: state.settings
      })
    }
  )
);

export function formatDuration(seconds: number): string {
  const d = addSeconds(new Date(0), seconds);
  const h = d.getUTCHours().toString().padStart(2, "0");
  const m = d.getUTCMinutes().toString().padStart(2, "0");
  const s = d.getUTCSeconds().toString().padStart(2, "0");
  return `${h}:${m}:${s}`;
}

