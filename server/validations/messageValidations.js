const Joi = require("joi");

const objectId = Joi.string().pattern(/^[0-9a-fA-F]{24}$/);

const createMessageSchema = Joi.object({
  // `from` is ignored server-side; sender always comes from JWT
  from: objectId.optional(),
  message: Joi.string().required().max(2000),
  projectId: objectId.required(),
  mentionedUsers: Joi.array().items(objectId).optional(),
  linkedTask: objectId.allow(null).optional(),
  linkedTasks: Joi.array().items(objectId).optional(),
}).unknown(false);

const getMessagesSchema = Joi.object({
  projectId: objectId.required(),
  before: Joi.date().iso().optional(),
  limit: Joi.number().integer().min(1).max(50).optional(),
}).unknown(false);

module.exports = {
  createMessageSchema,
  getMessagesSchema,
};
