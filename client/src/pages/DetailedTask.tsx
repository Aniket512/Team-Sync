import { useEffect } from "react";
import { setCurrentTask } from "../redux/slices/taskSlice";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { TaskDescription } from "../components/Tasks/TaskDescription";
import {
  Divider,
} from "@nextui-org/react";
import { TaskComments } from "../components/Tasks/TaskComments";
import { TaskFields } from "../components/Tasks/TaskFields";
import { useParams } from "react-router-dom";
import { getOrUpdateTask } from "../api/urls";
import { toast } from "react-toastify";
import { AddComment } from "../components/Tasks/AddComment";
import apiClient from "../api/apiClient";

export const DetailedTask = () => {
  const task = useAppSelector((state) => state.tasks.currentTask);
  const { taskId } = useParams();
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (taskId) {
      apiClient
        .get(getOrUpdateTask(taskId))
        .then((res) => {
          dispatch(setCurrentTask(res?.data));
        })
        .catch((err) => {
          console.error(err);
          toast.error(err?.message);
        });
    }
  }, [dispatch, taskId]);

  return (
    <div className="flex min-h-full justify-between p-4 md:p-6 flex-col md:flex-row gap-4 md:gap-2">
      <div className="flex flex-col md:w-3/4 gap-2">
        {task && <TaskDescription />}
        <Divider />
        {task?.comments.map((comment) => {
          return <TaskComments key={comment._id} comment={comment} />;
        })}
        <AddComment />
      </div>
      {task && <TaskFields task={task} />}
    </div>
  );
};
