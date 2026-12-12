const Invitation = require("../models/Invitation");
const Notification = require("../models/Notification");
const User = require("../models/User");
const logger = require("../utils/logger");
const {
  assertProjectMember,
  respondError,
} = require("../utils/projectAccess");
const { emitNotificationToUser } = require("../socket.service");

const getInvitations = async (req, res) => {
  try {
    const invitations = await Invitation.find({
      userId: req.user._id,
      status: "pending",
    }).populate({
      path: "projectId",
      select: "name",
    });
    return res.status(200).json(invitations);
  } catch (err) {
    return respondError(
      res,
      err,
      "An error occurred while fetching the invitations",
      logger
    );
  }
};

const sendInvitation = async (req, res) => {
  try {
    const { projectId, email, role } = req.body;
    // Only project admins can invite people
    const project = await assertProjectMember(projectId, req.user._id, {
      adminOnly: true,
    });

    const recipientUser = await User.findOne({ email }).select(
      "name email image"
    );
    if (!recipientUser) {
      return res.status(404).json({
        success: false,
        message: "User not found with the provided email",
      });
    }

    const alreadyMember = project.members.some(
      (m) => String(m.user) === String(recipientUser._id)
    );
    if (alreadyMember) {
      return res.status(400).json({
        success: false,
        message: "User is already a project member",
      });
    }

    const existingInvitation = await Invitation.findOne({
      projectId,
      userId: recipientUser._id,
      status: { $in: ["pending", "accepted"] },
    });

    if (existingInvitation) {
      return res.status(400).json({
        success: false,
        message: "Invitation already sent or accepted for the user and project",
      });
    }

    const invitation = await Invitation.create({
      projectId,
      userId: recipientUser._id,
    });

    const notification = await Notification.create({
      projectId,
      userId: recipientUser._id,
      title: `You have received an invitation for project ${project.name}`,
      type: "team_invitation",
    });

    await emitNotificationToUser(notification);

    return res.status(200).json({
      invitation,
      notification,
      role: role || "member",
    });
  } catch (err) {
    return respondError(res, err, "An error occurred while sending invitation", logger);
  }
};

const handleInvitation = async (req, res) => {
  try {
    const { decision } = req.body;

    const invitation = await Invitation.findById(req.params.id).populate(
      "projectId"
    );
    if (!invitation) {
      return res
        .status(404)
        .json({ success: false, message: "Invitation not found" });
    }

    // Only the invitee can accept or reject
    if (String(invitation.userId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: this invitation is not for you",
      });
    }

    if (invitation.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `Invitation already ${invitation.status}`,
      });
    }

    const project = invitation.projectId;
    if (!project) {
      return res
        .status(404)
        .json({ success: false, message: "Project not found" });
    }

    if (decision === "accept") {
      invitation.status = "accepted";
      const alreadyMember = project.members.some(
        (m) => String(m.user) === String(req.user._id)
      );
      if (!alreadyMember) {
        project.members.push({
          user: req.user._id,
          isAdmin: false,
        });
        await project.save();
      }
    } else {
      invitation.status = "rejected";
    }

    await invitation.save();

    const user = await User.findById(req.user._id).select("name");

    const notification = await Notification.create({
      userId: project.createdBy,
      projectId: project._id,
      title: `Your invitation for project ${project.name} has been ${decision}ed by ${user?.name || "a user"}`,
      type: "info",
    });

    await emitNotificationToUser(notification);

    return res.status(200).json({
      notification,
      success: true,
      message: `Invitation ${decision}ed successfully`,
    });
  } catch (err) {
    return respondError(res, err, "Error handling invitation", logger);
  }
};

module.exports = {
  getInvitations,
  sendInvitation,
  handleInvitation,
};
