import React from "react";
import toast from "react-hot-toast";
import { useAppStore } from "../state/appStore";

type DialogState =
  | {
      type: "delete" | "edit";
      projectId: string;
      projectName: string;
      description?: string;
    }
  | null;

export const ProjectsPage: React.FC = () => {
  const { projects, createProject, updateProject, deleteProject } = useAppStore();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [dialog, setDialog] = React.useState<DialogState>(null);
  const [editName, setEditName] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Project name is required.");
      return;
    }
    await createProject({ projectName: trimmedName, description: description.trim() });
    setName("");
    setDescription("");
    toast.success("Project created successfully.");
  };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h2 className="text-lg font-semibold text-white">Projects</h2>
          <p className="text-xs text-slate-400 mt-1">
            Organize your work into simple projects.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)] gap-6 items-start">
        <form onSubmit={handleCreate} className="card space-y-4">
          <h3 className="text-sm font-semibold text-white">Create Project</h3>
          <p className="text-xs text-slate-400">
            Keep projects short, focused and consistent. You can always update the name or
            description later.
          </p>
          <div className="space-y-1">
            <label className="label">Project Name *</label>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Client Website Redesign"
            />
          </div>
          <div className="space-y-1">
            <label className="label">Description</label>
            <textarea
              className="input min-h-[96px] resize-none"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of this project"
            />
          </div>
          <button type="submit" className="btn-primary w-full">
            Save Project
          </button>
        </form>

        <div className="card space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">All Projects</h3>
              <p className="text-xs text-slate-400">
                Quickly switch status or rename existing projects.
              </p>
            </div>
            <p className="text-[11px] text-slate-500">
              Total projects:{" "}
              <span className="font-semibold text-slate-200">{projects.length}</span>
            </p>
          </div>

          {projects.length === 0 ? (
            <p className="text-xs text-slate-400">No projects yet. Create your first one.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table min-w-[640px]">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th className="w-40 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((p) => (
                    <tr key={p.projectId}>
                      <td className="font-medium align-top">{p.projectName}</td>
                      <td className="text-xs text-slate-400 align-top max-w-xs">
                        <div className="line-clamp-3">{p.description}</div>
                      </td>
                      <td className="align-top">
                        <select
                          className="select text-xs max-w-[120px]"
                          value={p.status}
                          onChange={(e) =>
                            updateProject(p.projectId, {
                              status: e.target.value as "active" | "completed"
                            })
                          }
                        >
                          <option value="active">Active</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                      <td className="text-right align-top">
                        <div className="inline-flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2">
                          <button
                            className="btn-secondary text-xs px-3 py-1"
                            type="button"
                            onClick={() => {
                              setEditName(p.projectName);
                              setEditDescription(p.description);
                              setDialog({
                                type: "edit",
                                projectId: p.projectId,
                                projectName: p.projectName,
                                description: p.description
                              });
                            }}
                          >
                            Edit
                          </button>
                          <button
                            className="btn-secondary text-xs text-red-400 hover:text-red-300 px-3 py-1"
                            type="button"
                            onClick={() =>
                              setDialog({
                                type: "delete",
                                projectId: p.projectId,
                                projectName: p.projectName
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
        </div>
      </div>

      {dialog && dialog.type === "delete" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95">
          <div className="card max-w-md w-full mx-4">
            <div className="flex items-start gap-3 mb-3">
              <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-red-500/20 text-red-400 text-sm font-semibold">
                !
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">Delete this project?</h3>
                <p className="mt-1 text-sm text-slate-300">
                  This will remove the project and all of its tasks from your local history. This
                  action cannot be undone.
                </p>
                <p className="mt-2 text-sm">
                  <span className="text-slate-400">Project:</span>{" "}
                  <span className="font-semibold text-white">
                    {dialog?.projectName ?? ""}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4">
              <button
                className="btn-secondary text-xs"
                type="button"
                onClick={() => setDialog(null)}
              >
                Cancel
              </button>
              <button
                className="btn-primary text-xs bg-red-600 hover:bg-red-500"
                type="button"
                onClick={async () => {
                  if (!dialog) return;
                  await deleteProject(dialog.projectId);
                  setDialog(null);
                  toast.success("Project deleted.");
                }}
              >
                Yes, delete project
              </button>
            </div>
          </div>
        </div>
      )}

      {dialog && dialog.type === "edit" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95">
          <div className="card max-w-md w-full mx-4">
            <h3 className="text-sm font-semibold text-white mb-2">Edit project</h3>
            <p className="text-xs text-slate-400 mb-3">
              Update the project name or description. These changes affect all related tasks.
            </p>
            <div className="space-y-3">
              <div>
                <label className="label">Project Name *</label>
                <input
                  className="input text-sm"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea
                  className="input min-h-[96px] resize-none text-sm"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button
                className="btn-secondary text-xs"
                type="button"
                onClick={() => setDialog(null)}
              >
                Cancel
              </button>
              <button
                className="btn-primary text-xs"
                type="button"
                onClick={async () => {
                  if (!dialog) return;
                  const trimmed = editName.trim();
                  if (!trimmed) {
                    toast.error("Project name is required.");
                    return;
                  }
                  await updateProject(dialog.projectId, {
                    projectName: trimmed,
                    description: editDescription.trim()
                  });
                  setDialog(null);
                  toast.success("Project updated.");
                }}
              >
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

