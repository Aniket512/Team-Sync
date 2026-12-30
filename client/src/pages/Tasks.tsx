import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { getTasks } from "../api/urls";
import TaskCard from "../components/Tasks/TaskCard";
import { toast } from "react-toastify";
import AddTask from "../components/Tasks/AddTask";
import { setTasks } from "../redux/slices/taskSlice";
import { cachedGet, peekCache } from "../api/cache";
import { ListSkeleton } from "../components/ui/PageLoader";
import { TaskCardProps } from "../utils/types";
import { getErrorMessage } from "../utils/getErrorMessage";

export default function Tasks() {
  const { tasks, tasksProjectId } = useAppSelector((state) => state.tasks);
  const dispatch = useAppDispatch();
  const { projectId } = useParams();
  const cached = projectId ? peekCache<TaskCardProps[]>(getTasks(projectId)) : undefined;
  const hasCachedList = tasksProjectId === projectId || Boolean(cached);
  const [loading, setLoading] = useState(!hasCachedList);

  // Only show this project's tasks. Cached data paints immediately.
  const visibleTasks =
    tasksProjectId === projectId ? tasks : cached || [];

  useEffect(() => {
    if (!projectId) {
      return;
    }

    const url = getTasks(projectId);
    const fromCache = peekCache<TaskCardProps[]>(url);
    if (fromCache) {
      dispatch(setTasks({ projectId, tasks: fromCache }));
      setLoading(false);
    } else if (tasksProjectId !== projectId) {
      setLoading(true);
    }

    let cancelled = false;
    cachedGet<TaskCardProps[]>(url)
      .then((data) => {
        if (cancelled) return;
        dispatch(setTasks({ projectId, tasks: data || [] }));
      })
      .catch((err) => {
        if (cancelled) return;
        toast.error(getErrorMessage(err, "Failed to load tasks"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // tasksProjectId is only used to decide the first loading state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, projectId]);

  return (
    <div className="flex min-h-full flex-col">
      <div className="p-4 md:p-6">
        <div className="mb-6 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Tasks</h2>
          <AddTask />
        </div>
        {loading && visibleTasks.length === 0 ? (
          <ListSkeleton />
        ) : visibleTasks.length > 0 ? (
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleTasks.map((task) => (
              <TaskCard key={task._id} task={task} />
            ))}
          </div>
        ) : (
          <div className="text-sm text-default-500">No tasks found for this project</div>
        )}
      </div>
    </div>
  );
}
