import { PayloadAction, createSlice } from "@reduxjs/toolkit";
import { TaskCardProps, TaskDetailsProps } from "../../utils/types";

const initialState: {
  tasks: TaskCardProps[];
  currentTask: TaskDetailsProps | undefined;
  // Which project the `tasks` list belongs to, so we never flash another project's tasks.
  tasksProjectId: string | null;
} = {
  tasks: [],
  currentTask: undefined,
  tasksProjectId: null,
};

export const taskSlice = createSlice({
  name: "tasks",
  initialState,
  reducers: {
    setTasks: (
      state,
      action: PayloadAction<{ projectId: string; tasks: TaskCardProps[] }>
    ) => {
      state.tasks = action.payload.tasks;
      state.tasksProjectId = action.payload.projectId;
    },
    addNewTask: (state, action: PayloadAction<TaskCardProps>) => {
      state.tasks = [...state.tasks, action.payload];
    },
    setCurrentTask: (
      state,
      action: PayloadAction<TaskDetailsProps | undefined>
    ) => {
      state.currentTask = action.payload;
    },
  },
});

export const { setTasks, addNewTask, setCurrentTask } = taskSlice.actions;

export default taskSlice.reducer;
