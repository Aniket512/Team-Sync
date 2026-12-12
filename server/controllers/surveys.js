const Notification = require("../models/Notification");
const Survey = require("../models/Survey");
const SurveyAnswer = require("../models/SurveyAnswer");
const logger = require("../utils/logger");
const {
  assertProjectMember,
  assertSurveyAccess,
  isAdmin,
  respondError,
} = require("../utils/projectAccess");
const { emitNotificationToUser } = require("../socket.service");

const getSurvey = async (req, res) => {
  try {
    const { survey } = await assertSurveyAccess(
      req.params.surveyId,
      req.user._id
    );
    return res.status(200).json(survey);
  } catch (err) {
    return respondError(res, err, "An error occurred while fetching the survey.", logger);
  }
};

const createSurvey = async (req, res) => {
  try {
    const { title, description, projectId, choices } = req.body;
    const project = await assertProjectMember(projectId, req.user._id);

    const savedSurvey = await Survey.create({
      title,
      description,
      projectId,
      createdBy: req.user._id,
      choices,
    });

    const projectMembers = project.members.filter(
      (member) => String(member.user) !== String(req.user._id)
    );

    const notifications = await Notification.insertMany(
      projectMembers.map((member) => ({
        userId: member.user,
        title: `A new survey "${title}" has been created in the project "${project.name}"`,
        contentId: savedSurvey._id,
        type: "survey",
        projectId,
      }))
    );

    for (const notification of notifications) {
      await emitNotificationToUser(notification);
    }

    return res.status(201).json({ survey: savedSurvey, notifications });
  } catch (err) {
    return respondError(res, err, "An error occurred while creating the survey.", logger);
  }
};

const patchSurvey = async (req, res) => {
  try {
    const { survey, project } = await assertSurveyAccess(
      req.params.surveyId,
      req.user._id
    );

    // Only creator or admin may close
    const isCreator = String(survey.createdBy) === String(req.user._id);
    if (!isCreator && !isAdmin(project, req.user._id)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    survey.open = false;
    const updatedSurvey = await survey.save();

    const projectMembers = project.members.filter(
      (member) => String(member.user) !== String(req.user._id)
    );

    const notifications = await Notification.insertMany(
      projectMembers.map((member) => ({
        userId: member.user,
        type: "survey",
        contentId: survey._id,
        title: `Survey "${survey.title}" has just been closed. See the results`,
        projectId: project._id,
      }))
    );

    for (const notification of notifications) {
      await emitNotificationToUser(notification);
    }

    return res.status(200).json({ survey: updatedSurvey, notifications });
  } catch (err) {
    return respondError(res, err, "An error occurred while closing the survey.", logger);
  }
};

const fetchSurveyAnswers = async (req, res) => {
  try {
    const { survey } = await assertSurveyAccess(
      req.params.surveyId,
      req.user._id
    );
    const answers = await SurveyAnswer.find({ surveyId: survey._id });
    return res.status(200).json(answers);
  } catch (err) {
    return respondError(res, err, "An error occurred while fetching the answers.", logger);
  }
};

const submitSurveyAnswer = async (req, res) => {
  try {
    const { choiceId } = req.body;
    const { survey } = await assertSurveyAccess(
      req.params.surveyId,
      req.user._id
    );

    // Closed surveys cannot accept new answers
    if (!survey.open) {
      return res.status(400).json({ message: "Survey is closed" });
    }

    const validChoice = survey.choices.some(
      (c) => String(c._id) === String(choiceId)
    );
    if (!validChoice) {
      return res.status(400).json({ message: "Invalid choice selected" });
    }

    let answer = await SurveyAnswer.findOne({
      surveyId: survey._id,
      userId: req.user._id,
    });

    if (answer) {
      answer.choiceId = choiceId;
    } else {
      answer = new SurveyAnswer({
        surveyId: survey._id,
        userId: req.user._id,
        choiceId,
      });
    }

    await answer.save();
    return res.status(201).json(answer);
  } catch (err) {
    return respondError(res, err, "An error occurred while saving the response.", logger);
  }
};

const deleteSurvey = async (req, res) => {
  try {
    const { survey, project } = await assertSurveyAccess(
      req.params.surveyId,
      req.user._id
    );

    const isCreator = String(survey.createdBy) === String(req.user._id);
    if (!isCreator && !isAdmin(project, req.user._id)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    await survey.deleteOne();
    return res.status(200).json({ data: null, message: "Survey deleted" });
  } catch (err) {
    return respondError(res, err, "An error occurred while deleting the survey.", logger);
  }
};

module.exports = {
  getSurvey,
  createSurvey,
  patchSurvey,
  fetchSurveyAnswers,
  submitSurveyAnswer,
  deleteSurvey,
};
