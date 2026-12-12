/**
 * Centralized validation schemas.
 * Import from here: const { createProjectSchema } = require("../validations");
 */

const {
  createProjectSchema,
  patchProjectSchema,
} = require("./projectValidations");

const {
  createTaskSchema,
  patchTaskSchema,
  addTaskCommentSchema,
} = require("./taskValidations");

const {
  createSurveySchema,
  patchSurveySchema,
  submitSurveyAnswerSchema,
} = require("./surveyValidations");

const {
  createInvitationSchema,
  handleInvitationSchema,
} = require("./invitationValidations");

const {
  createMessageSchema,
  getMessagesSchema,
} = require("./messageValidations");

module.exports = {
  createProjectSchema,
  patchProjectSchema,
  createTaskSchema,
  patchTaskSchema,
  addTaskCommentSchema,
  createSurveySchema,
  patchSurveySchema,
  submitSurveyAnswerSchema,
  createInvitationSchema,
  handleInvitationSchema,
  createMessageSchema,
  getMessagesSchema,
};
