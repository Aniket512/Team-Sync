const Notification = require("../models/Notification");
const Task = require("../models/Task");
const logger = require("../utils/logger");
const {
  assertProjectMember,
  assertTaskAccess,
  respondError,
} = require("../utils/projectAccess");
const { emitNotificationToUser } = require("../socket.service");

const USER_SAFE_FIELDS = "name email image";

const createTask = async (req, res) => {
  try {
    const { name, description, deadline, projectId } = req.body;
    await assertProjectMember(projectId, req.user._id);

    const task = await Task.create({
      name,
      description,
      deadline,
      projectId,
      createdBy: req.user._id,
    });
    return res.status(201).json(task);
  } catch (err) {
    return respondError(res, err, "An error occurred while creating the task.", logger);
  }
};

const patchTask = async (req, res) => {
  try {
    const { description, status, deadline, assignees } = req.body;
    const { task } = await assertTaskAccess(req.params.id, req.user._id);

    if (description !== undefined) task.description = description;
    if (status !== undefined) task.status = status;
    if (deadline !== undefined) task.deadline = deadline;
    if (assignees !== undefined) task.assignees = assignees;

    const updatedTask = await task.save();

    let newNotification = null;
    if (Array.isArray(assignees)) {
      for (const userId of assignees) {
        if (String(userId) === String(req.user._id)) continue;

        const existingNotification = await Notification.findOne({
          projectId: task.projectId,
          userId,
          contentId: task._id,
          read: false,
          type: "task_assignment",
        });

        if (!existingNotification) {
          const notification = await Notification.create({
            projectId: task.projectId,
            userId,
            contentId: task._id,
            title: `You have been assigned a new task "${task.name}"`,
            type: "task_assignment",
          });
          newNotification = notification;
          await emitNotificationToUser(notification);
        }
      }
    }

    await updatedTask.populate([
      { path: "assignees", select: USER_SAFE_FIELDS },
      { path: "comments.user", select: USER_SAFE_FIELDS },
    ]);
    return res
      .status(200)
      .json({ task: updatedTask, notification: newNotification });
  } catch (err) {
    return respondError(res, err, "An error occurred while updating the task.", logger);
  }
};

const deleteTask = async (req, res) => {
  try {
    const { task } = await assertTaskAccess(req.params.id, req.user._id);
    await task.deleteOne();
    return res.status(200).json({ data: null, message: "Task deleted" });
  } catch (err) {
    return respondError(res, err, "An error occurred while deleting the task.", logger);
  }
};

const addTaskComment = async (req, res) => {
  try {
    const { comment } = req.body;
    const { task } = await assertTaskAccess(req.params.id, req.user._id);

    task.comments.push({
      text: comment,
      user: req.user._id,
    });

    const updatedTask = await task.save();
    await updatedTask.populate({
      path: "comments.user",
      select: USER_SAFE_FIELDS,
    });
    return res.status(200).json({ task: updatedTask });
  } catch (err) {
    return respondError(res, err, "An error occurred while adding the comment.", logger);
  }
};

const getTask = async (req, res) => {
  try {
    const { task } = await assertTaskAccess(req.params.id, req.user._id);
    await task.populate([
      { path: "comments.user", select: USER_SAFE_FIELDS },
      { path: "assignees", select: USER_SAFE_FIELDS },
    ]);
    return res.status(200).json(task);
  } catch (err) {
    return respondError(res, err, "An error occurred while fetching the task.", logger);
  }
};

module.exports = {
  createTask,
  patchTask,
  deleteTask,
  getTask,
  addTaskComment,
};
