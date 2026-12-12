const Joi = require("joi");

const objectId = Joi.string().pattern(/^[0-9a-fA-F]{24}$/);

// Aligned with models/Survey.js (title + choices)
const createSurveySchema = Joi.object({
  title: Joi.string().required().max(100),
  description: Joi.string().allow("").max(1000),
  projectId: objectId.required(),
  choices: Joi.array()
    .items(
      Joi.object({
        text: Joi.string().trim().min(1).required().max(200),
      }).unknown(false)
    )
    .min(2)
    .required(),
}).unknown(false);

// Closing a survey is a dedicated action; body may be empty
const patchSurveySchema = Joi.object({
  open: Joi.boolean().valid(false),
}).unknown(false);

const submitSurveyAnswerSchema = Joi.object({
  choiceId: objectId.required(),
}).unknown(false);

module.exports = {
  createSurveySchema,
  patchSurveySchema,
  submitSurveyAnswerSchema,
};
