import {
  ArrowLeft,
  CalendarDays,
  LayoutDashboard,
  MessagesSquare,
  Presentation,
  Settings,
  Users,
  Vote,
  X,
} from "lucide-react";
import { Link, NavLink, useParams } from "react-router-dom";
import { SidebarProps } from "../../utils/types";
import { useAppSelector } from "../../redux/hooks";

// Nav items stay mounted even while project details are still loading.
const NAV_ITEMS = [
  { path: "dashboard", label: "Overview", icon: LayoutDashboard },
  { path: "chat", label: "Chat", icon: MessagesSquare },
  { path: "collab", label: "Collab", icon: Presentation },
  { path: "tasks", label: "Tasks", icon: CalendarDays },
  { path: "surveys", label: "Surveys", icon: Vote },
  { path: "settings", label: "Settings", icon: Settings },
] as const;

export default function Sidebar({ open, setOpen }: SidebarProps) {
  const { projectId } = useParams();
  const currentProject = useAppSelector((state) => state.projects.currentProject);
  const listedProject = useAppSelector((state) =>
    state.projects.projects.find((p) => p._id === projectId)
  );

  // Prefer live project details, then the projects list, then a generic label.
  const projectName =
    currentProject && currentProject._id === projectId
      ? currentProject.name
      : listedProject?.name || "Project";

  const closeOnMobile = () => setOpen(false);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? "bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300"
        : "text-default-600 hover:bg-default-100 dark:text-default-400 dark:hover:bg-default-100/10"
    }`;

  return (
    <>
      {/* Dim the page on small screens when the drawer is open */}
      {open && (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={closeOnMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] shrink-0 flex-col border-r border-border bg-white dark:bg-gray-900 transition-transform duration-200 md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center gap-2 border-b border-border px-4">
          <Users size={20} className="shrink-0 text-orange-600" />
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold tracking-tight">
            {projectName}
          </h2>
          <button
            type="button"
            className="rounded-md p-1 text-default-500 hover:bg-default-100 md:hidden"
            onClick={closeOnMobile}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {projectId &&
            NAV_ITEMS.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={`/projects/${projectId}/${path}`}
                className={linkClass}
                onClick={closeOnMobile}
              >
                <Icon size={18} className="shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
        </nav>

        <div className="border-t border-border p-3">
          <Link
            to="/projects"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-default-600 hover:bg-default-100 dark:text-default-400 dark:hover:bg-default-100/10"
            onClick={closeOnMobile}
          >
            <ArrowLeft size={18} />
            <span>All projects</span>
          </Link>
        </div>
      </aside>
    </>
  );
}
