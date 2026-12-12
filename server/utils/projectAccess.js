const mongoose = require("mongoose");
const Project = require("../models/Project");
const Task = require("../models/Task");
const Survey = require("../models/Survey");
const { AppError } = require("./errorHandler");

const isMember = (project, userId) => {
  if (!project?.members?.length || !userId) return false;
  const id = String(userId);
  return project.members.some((m) => String(m.user) === id);
};

const isAdmin = (project, userId) => {
  if (!project?.members?.length || !userId) return false;
  const id = String(userId);
  return project.members.some(
    (m) => String(m.user) === id && Boolean(m.isAdmin)
  );
};

const assertObjectId = (value, label = "id") => {
  if (!value || !mongoose.Types.ObjectId.isValid(String(value))) {
    throw new AppError(`Invalid ${label}`, 400);
  }
};

// Use at the top of a controller when the route directly knows the project id.
const assertProjectMember = async (
  projectId,
  userId,
  { adminOnly = false } = {}
) => {
  assertObjectId(projectId, "project id");
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError("Project not found", 404);
  }
  if (!isMember(project, userId)) {
    throw new AppError("Forbidden: not a project member", 403);
  }
  if (adminOnly && !isAdmin(project, userId)) {
    throw new AppError("Forbidden: admin access required", 403);
  }
  return project;
};

// Task routes do not know projectId up front, so load task first, then check project.
const assertTaskAccess = async (taskId, userId) => {
  assertObjectId(taskId, "task id");
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError("Task not found", 404);
  }
  const project = await assertProjectMember(task.projectId, userId);
  return { task, project };
};

// Same idea as tasks: survey belongs to a project, so access is checked via parent project.
const assertSurveyAccess = async (surveyId, userId) => {
  assertObjectId(surveyId, "survey id");
  const survey = await Survey.findById(surveyId);
  if (!survey) {
    throw new AppError("Survey not found", 404);
  }
  const project = await assertProjectMember(survey.projectId, userId);
  return { survey, project };
};

// Lets controllers keep one small catch block for both authz and server errors.
const respondError = (res, err, fallbackMessage, logger) => {
  if (err?.isOperational) {
    return res.status(err.statusCode).json({ message: err.message });
  }
  if (logger) {
    logger.error(fallbackMessage, { message: err.message });
  }
  return res.status(500).json({
    status: "error",
    statusCode: 500,
    message: fallbackMessage,
  });
};

module.exports = {
  isMember,
  isAdmin,
  assertProjectMember,
  assertTaskAccess,
  assertSurveyAccess,
  respondError,
};
