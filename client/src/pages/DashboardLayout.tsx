import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Outlet, useNavigate, useParams } from "react-router-dom";
import { Notifications } from "../components/ui/Notifications";
import { UserNav } from "../components/ui/UserNav";
import { Button } from "@nextui-org/react";
import Sidebar from "../components/Dashboard/Sidebar";
import { ThemeSwitcher } from "../components/ui/ThemeSwitcher";
import { useAppDispatch } from "../redux/hooks";
import { setCurrentProject } from "../redux/slices/projectSlice";
import { getOrUpdateProject } from "../api/urls";
import { getUserId } from "../configs/auth";
import { connectSocket, socket } from "../configs/SocketProvider";
import apiClient from "../api/apiClient";
import { toast } from "react-toastify";
import { getErrorMessage } from "../utils/getErrorMessage";

export const DashboardLayout = () => {
  const { projectId } = useParams();
  const userId = getUserId();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const dispatch = useAppDispatch();
  const socketRef = useRef(socket);
  const navigate = useNavigate();

  useEffect(() => {
    if (!projectId) {
      return;
    }
    let cancelled = false;
    apiClient
      .get(getOrUpdateProject(projectId))
      .then((res) => {
        if (!cancelled) {
          dispatch(setCurrentProject(res?.data));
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
    <div className="flex-col">
      <div className="flex h-full">
        <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />
        <main className="grow h-full flex flex-col max-h-full overflow-x-hidden">
          <header className="px-3 py-1 border-b border-border h-[4.5rem] flex items-center">
            <div className="flex items-center grow">
              <Button
                onClick={() => setSidebarOpen((prev) => !prev)}
                variant="bordered"
                isIconOnly
                className={`transition-all duration-100 md:hidden 
                  ${sidebarOpen ? "ml-[4.5rem]" : "ml-0"}`}
              >
                {sidebarOpen ? <ChevronLeft /> : <ChevronRight />}
              </Button>
              <div className="ml-auto flex items-center gap-2">
                <Notifications />
                <UserNav />
                <ThemeSwitcher />
              </div>
            </div>
          </header>
          <div className="grow flex flex-col">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
