const Excalidraw = require("../models/Excalidraw");
const Invitation = require("../models/Invitation");
const Project = require("../models/Project");
const Survey = require("../models/Survey");
const Task = require("../models/Task");
const logger = require("../utils/logger");
const {
  assertProjectMember,
  respondError,
} = require("../utils/projectAccess");

// Never populate password hashes onto project members / assignees
const USER_SAFE_FIELDS = "name email image";

const getProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      "members.user": req.user._id,
    }).select("name description isActive");
    return res.status(200).json(projects);
  } catch (err) {
    return respondError(res, err, "An error occurred while fetching the projects.", logger);
  }
};

const createProject = async (req, res) => {
  try {
    const { name, description, projectType } = req.body;
    const savedProject = await Project.create({
      name,
      description,
      projectType,
      createdBy: req.user._id,
      members: [{ user: req.user._id, isAdmin: true }],
    });
    return res.status(201).json(savedProject);
  } catch (err) {
    return respondError(res, err, "An error occurred while creating the project.", logger);
  }
};

const patchProject = async (req, res) => {
  try {
    const { name, description, projectType, isActive } = req.body;
    const project = await assertProjectMember(req.params.id, req.user._id);

    if (name !== undefined) project.name = name;
    if (description !== undefined) project.description = description;
    if (projectType !== undefined) project.projectType = projectType;
    if (isActive !== undefined) project.isActive = isActive;

    const updated = await project.save();
    return res.status(200).json(updated);
  } catch (err) {
    return respondError(res, err, "An error occurred while updating the project.", logger);
  }
};

const getProjectDetails = async (req, res) => {
  try {
    await assertProjectMember(req.params.id, req.user._id);

    const project = await Project.findById(req.params.id).populate(
      "members.user",
      USER_SAFE_FIELDS
    );

    const invitationsCount = await Invitation.countDocuments({
      projectId: req.params.id,
      status: "pending",
    });

    return res.status(200).json({
      ...project.toObject(),
      pendingInvites: invitationsCount,
    });
  } catch (err) {
    return respondError(
      res,
      err,
      "An error occurred while fetching the project details.",
      logger
    );
  }
};

const getProjectTasks = async (req, res) => {
  try {
    await assertProjectMember(req.params.id, req.user._id);
    const tasks = await Task.find({ projectId: req.params.id }).populate(
      "assignees",
      USER_SAFE_FIELDS
    );
    return res.status(200).json(tasks);
  } catch (err) {
    return respondError(res, err, "An error occurred while fetching the tasks.", logger);
  }
};

const getProjectSurveys = async (req, res) => {
  try {
    await assertProjectMember(req.params.id, req.user._id);
    const surveys = await Survey.find({ projectId: req.params.id });
    return res.status(200).json(surveys);
  } catch (err) {
    return respondError(res, err, "An error occurred while fetching the surveys.", logger);
  }
};

const getProjectExcalidraws = async (req, res) => {
  try {
    await assertProjectMember(req.params.id, req.user._id);
    const excalidraw = await Excalidraw.findOne({ projectId: req.params.id });
    return res.status(200).json(excalidraw);
  } catch (err) {
    return respondError(
      res,
      err,
      "An error occurred while fetching the whiteboard.",
      logger
    );
  }
};

module.exports = {
  getProjects,
  createProject,
  patchProject,
  getProjectTasks,
  getProjectDetails,
  getProjectSurveys,
  getProjectExcalidraws,
};
