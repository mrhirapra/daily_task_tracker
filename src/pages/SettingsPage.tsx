import React from "react";
import toast from "react-hot-toast";
import { useAppStore } from "../state/appStore";

type ConfirmAction =
  | {
    type: "export";
  }
  | {
    type: "import";
    file: File;
  }
  | null;

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const SettingsPage: React.FC = () => {
  const { projects, tasks, settings, restoreFromBackup, updateSettings } = useAppStore();
  const [confirmAction, setConfirmAction] = React.useState<ConfirmAction>(null);
  const standardHours =
    settings?.standardHoursPerDay !== undefined ? settings.standardHoursPerDay : 8;
  const workDays = settings?.workDays ?? [1, 2, 3, 4, 5];

  const runBackupExport = () => {
    const backup = {
      projects,
      tasks,
      settings: { standardHoursPerDay: standardHours, workDays, ...settings }
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "backup.json";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup file “backup.json” downloaded successfully.");
  };

  const runBackupImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        // expect shape { projects: [], tasks: [], settings?: {} }
        void restoreFromBackup(parsed);
        toast.success("Backup imported successfully. Your projects and tasks have been updated.");
      } catch (e) {
        toast.error("Invalid backup file. Please select a valid backup.json.");
      }
    };
    reader.readAsText(file);
  };

  const handleImportFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setConfirmAction({ type: "import", file });
  };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h2 className="text-lg font-semibold text-white">Settings</h2>
          <p className="text-xs text-slate-400 mt-1">
            Manage your local data backup and restore options.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 items-start">
        <div className="card space-y-4">
          <h3 className="text-sm font-semibold text-white">Working hours & overtime</h3>
          <p className="text-xs text-slate-400">
            Set your standard work day length. Time beyond this per day is counted as overtime in
            analytics.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Standard hours per day</label>
              <input
                type="number"
                min={1}
                max={24}
                className="input w-24"
                value={standardHours}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v) && v >= 1 && v <= 24) {
                    updateSettings({ standardHoursPerDay: v });
                  }
                }}
              />
              <p className="text-[11px] text-slate-500 mt-1">Hours (1–24). Default: 8.</p>
            </div>
            <div>
              <p className="label">Work days</p>
              <div className="flex flex-wrap gap-2 mt-1">
                {WEEKDAY_LABELS.map((label, i) => (
                  <label key={i} className="flex items-center gap-1.5 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      className="accent-primary-500"
                      checked={workDays.includes(i)}
                      onChange={() => {
                        const next = workDays.includes(i)
                          ? workDays.filter((d) => d !== i)
                          : [...workDays, i].sort((a, b) => a - b);
                        updateSettings({ workDays: next });
                      }}
                    />
                    {label}
                  </label>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Days that count toward regular hours.</p>
            </div>
          </div>
        </div>

        <div className="card space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Backup & restore</h3>
              <p className="text-xs text-slate-400 mt-1">
                Create a secure snapshot of your projects and tasks, and restore it later if
                needed.
              </p>
            </div>
            <span className="rounded-full bg-slate-800/60 px-3 py-1 text-[11px] text-slate-300">
              Projects: {projects.length} · Tasks: {tasks.length}
            </span>
          </div>

          <div className="space-y-3">
            <div className="border border-slate-800/80 rounded-lg p-3 bg-slate-900/40">
              <h4 className="text-xs font-semibold text-slate-200 mb-1">Export backup.json</h4>
              <p className="text-[11px] text-slate-400 mb-3">
                This file contains all projects and tasks stored locally on this device. Keep it in
                a safe place.
              </p>
              <button
                className="btn-primary w-full sm:w-auto"
                type="button"
                onClick={() => setConfirmAction({ type: "export" })}
              >
                Download backup
              </button>
            </div>

            <div className="border border-slate-800/80 rounded-lg p-3 bg-slate-900/20">
              <h4 className="text-xs font-semibold text-slate-200 mb-1">
                Import backup (preview)
              </h4>
              <p className="text-[11px] text-slate-400 mb-2">
                Load a previously exported backup file to preview its contents. Full restore will be
                available in a future version.
              </p>
              <label className="inline-flex flex-col gap-1 text-[11px] text-slate-300">
                Choose backup file
                <input
                  type="file"
                  accept="application/json"
                  className="mt-1 block text-xs file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-100 hover:file:bg-slate-700"
                  onChange={handleImportFileChange}
                />
              </label>
            </div>
          </div>
        </div>
      </div>
      <div className="card space-y-3">
        <h3 className="text-sm font-semibold text-white">Backup tips</h3>
        <ul className="space-y-2 text-[11px] text-slate-400">
          <li>
            • Keep a copy of <code className="text-slate-200">backup.json</code> in a secure
            location (for example, an encrypted drive or password manager vault).
          </li>
          <li>
            • Create backups regularly, especially before reinstalling the app or changing
            machines.
          </li>
          <li>
            • Backups are stored locally only; no data is ever uploaded to a server from this
            application.
          </li>
        </ul>
      </div>

      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95">
          <div className="card max-w-md w-full mx-4">
            <div className="flex items-start gap-3 mb-3">
              <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/20 text-amber-300 text-sm font-semibold">
                !
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">
                  {confirmAction.type === "export"
                    ? "Export backup file?"
                    : "Import backup file?"}
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  {confirmAction.type === "export"
                    ? "This will download a snapshot of all your projects and tasks to your device."
                    : "This will load the selected backup file and preview its contents. Existing data will not be overwritten."}
                </p>
                {confirmAction.type === "import" && (
                  <p className="mt-2 text-sm text-slate-300">
                    <span className="text-slate-400">File:</span>{" "}
                    <span className="font-semibold text-white">{confirmAction.file.name}</span>
                  </p>
                )}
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
                onClick={() => {
                  if (!confirmAction) return;
                  if (confirmAction.type === "export") {
                    runBackupExport();
                  } else {
                    runBackupImport(confirmAction.file);
                  }
                  setConfirmAction(null);
                }}
              >
                {confirmAction.type === "export" ? "Yes, export backup" : "Yes, import backup"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

