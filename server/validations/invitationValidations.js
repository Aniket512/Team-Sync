const Joi = require("joi");

const objectId = Joi.string().pattern(/^[0-9a-fA-F]{24}$/);

const createInvitationSchema = Joi.object({
  email: Joi.string().email().required(),
  projectId: objectId.required(),
  role: Joi.string().valid("admin", "member").default("member"),
}).unknown(false);

const handleInvitationSchema = Joi.object({
  decision: Joi.string().valid("accept", "reject").required(),
}).unknown(false);

module.exports = {
  createInvitationSchema,
  handleInvitationSchema,
};
