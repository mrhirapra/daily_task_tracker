import React from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { DashboardPage } from "./pages/DashboardPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { TasksPage } from "./pages/TasksPage";
import { HistoryPage } from "./pages/HistoryPage";
import { ExportPage } from "./pages/ExportPage";
import { SettingsPage } from "./pages/SettingsPage";
import { useAppStore } from "./state/appStore";

const App: React.FC = () => {
  const initFromDisk = useAppStore((s) => s.initFromDisk);
  const location = useLocation();

  const pathname = location.pathname.split("?")[0];

  const pageMeta: Record<
    string,
    {
      title: string;
      subtitle: string;
    }
  > = {
    "/": {
      title: "Dashboard",
      subtitle: "Overview of your work and productivity"
    },
    "/analytics": {
      title: "Analytics",
      subtitle: "Overtime trends and weekly insights"
    },
    "/projects": {
      title: "Projects",
      subtitle: "Create and organize your projects"
    },
    "/tasks": {
      title: "Tasks",
      subtitle: "Manage tasks and track time"
    },
    "/history": {
      title: "History",
      subtitle: "Review completed work across projects"
    },
    "/export": {
      title: "Export",
      subtitle: "Generate Excel reports from your data"
    },
    "/settings": {
      title: "Settings",
      subtitle: "Backup and application configuration"
    }
  };

  const currentMeta = pageMeta[pathname] ?? pageMeta["/"];

  React.useEffect(() => {
    initFromDisk();
  }, [initFromDisk]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="px-4 py-4 border-b border-slate-800">
          <h1 className="text-md font-semibold text-white">Daily Task Tracking</h1>
          {/* <p className="text-xs text-slate-400 mt-1">Offline desktop productivity</p> */}
        </div>
        <nav className="flex-1 py-3 space-y-1 text-sm">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
            }
          >
            Dashboard
          </NavLink>
          <NavLink
            to="/analytics"
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
            }
          >
            Analytics
          </NavLink>
          <NavLink
            to="/projects"
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
            }
          >
            Projects
          </NavLink>
          <NavLink
            to="/tasks"
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
            }
          >
            Tasks
          </NavLink>
          <NavLink
            to="/history"
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
            }
          >
            History
          </NavLink>
          <NavLink
            to="/export"
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
            }
          >
            Export
          </NavLink>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
            }
          >
            Settings
          </NavLink>
        </nav>
      </aside>
      <main className="main-content">
        <header className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">{currentMeta.title}</h2>
            {/* <p className="text-[11px] text-slate-500 mt-0.5">{currentMeta.subtitle}</p> */}
          </div>
          <p className="text-xs text-slate-500">Daily Task Tracking System</p>
        </header>
        <section className="flex-1 overflow-auto p-6 space-y-6">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/export" element={<ExportPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </section>
      </main>
    </div>
  );
};

export default App;

