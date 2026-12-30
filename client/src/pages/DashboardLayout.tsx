import { Suspense, useEffect, useRef, useState } from "react";
import { Menu } from "lucide-react";
import { Outlet, useNavigate, useParams } from "react-router-dom";
import { Notifications } from "../components/ui/Notifications";
import { UserNav } from "../components/ui/UserNav";
import { Button } from "@nextui-org/react";
import Sidebar from "../components/Dashboard/Sidebar";
import { ThemeSwitcher } from "../components/ui/ThemeSwitcher";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { setCurrentProject } from "../redux/slices/projectSlice";
import { getOrUpdateProject } from "../api/urls";
import { getUserId } from "../configs/auth";
import { connectSocket, socket } from "../configs/SocketProvider";
import { toast } from "react-toastify";
import { getErrorMessage } from "../utils/getErrorMessage";
import { cachedGet, peekCache } from "../api/cache";
import { PageLoader } from "../components/ui/PageLoader";
import { ProjectDetails } from "../utils/types";

export const DashboardLayout = () => {
  const { projectId } = useParams();
  const userId = getUserId();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const dispatch = useAppDispatch();
  const socketRef = useRef(socket);
  const navigate = useNavigate();
  const currentProject = useAppSelector((state) => state.projects.currentProject);

  useEffect(() => {
    if (!projectId) {
      return;
    }

    const url = getOrUpdateProject(projectId);
    const cached = peekCache<ProjectDetails>(url);

    // Paint cached project details immediately so the shell does not wait.
    if (cached && currentProject?._id !== projectId) {
      dispatch(setCurrentProject(cached));
    }

    let cancelled = false;
    cachedGet<ProjectDetails>(url)
      .then((data) => {
        if (!cancelled) {
          dispatch(setCurrentProject(data));
        }
      })
      .catch((err) => {
        if (cancelled) return;
        toast.error(getErrorMessage(err, "Failed to load project"));
        if (err?.response?.status === 403 || err?.response?.status === 404) {
          navigate("/projects");
        }
      });
    return () => {
      cancelled = true;
    };
    // currentProject is read only to skip a redundant paint; fetch still runs on project change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, projectId, navigate]);

  // Register presence on mount, project change, and every socket reconnect
  useEffect(() => {
    if (!userId || !projectId) return;

    connectSocket();
    const activeSocket = socketRef.current;

    const joinPresence = () => {
      activeSocket.emit("add-user", userId, projectId);
      activeSocket.emit("request-users", projectId);
    };

    joinPresence();
    activeSocket.on("connect", joinPresence);

    return () => {
      activeSocket.off("connect", joinPresence);
      activeSocket.emit("leave-user");
    };
  }, [userId, projectId]);

  return (
    // Full viewport shell: sidebar stays put, only the main pane scrolls.
    <div className="flex h-dvh overflow-hidden bg-background">
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3">
          <Button
            onClick={() => setSidebarOpen((prev) => !prev)}
            variant="light"
            isIconOnly
            className="md:hidden"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Notifications />
            <UserNav />
            <ThemeSwitcher />
          </div>
        </header>
        {/* Lazy pages load inside this pane so the sidebar never unmounts */}
        <div className="min-h-0 flex-1 overflow-auto">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
};
