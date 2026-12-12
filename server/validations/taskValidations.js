const Joi = require("joi");

// Keep in sync with models/Task.js status enum
const TASK_STATUSES = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
];

const objectId = Joi.string().pattern(/^[0-9a-fA-F]{24}$/);

const createTaskSchema = Joi.object({
  name: Joi.string().required().max(100),
  description: Joi.string().allow("").max(1000),
  deadline: Joi.date().iso(),
  projectId: objectId.required(),
}).unknown(false);

const patchTaskSchema = Joi.object({
  description: Joi.string().allow("").max(1000),
  status: Joi.string().valid(...TASK_STATUSES),
  deadline: Joi.date().iso().allow(null),
  assignees: Joi.array().items(objectId),
}).unknown(false);

const addTaskCommentSchema = Joi.object({
  comment: Joi.string().required().max(500),
}).unknown(false);

module.exports = {
  TASK_STATUSES,
  createTaskSchema,
  patchTaskSchema,
  addTaskCommentSchema,
};
