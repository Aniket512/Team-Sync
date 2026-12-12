const Notification = require("../models/Notification");
const logger = require("../utils/logger");
const { sendServerError } = require("../utils/safeError");

const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({
      userId: req.user._id,
      read: false,
    }).sort({ createdAt: -1 });
    return res.status(200).json(notifications);
  } catch (err) {
    logger.error("Failed to fetch notifications", { message: err.message });
    return sendServerError(
      res,
      "An error occurred while fetching the notifications"
    );
  }
};

const markNotificationRead = async (req, res) => {
  try {
    const { notificationId } = req.params;

    // Only the recipient can mark their own notification as read
    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, userId: req.user._id },
      { read: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
    });
  } catch (error) {
    logger.error("Failed to mark notification as read", {
      message: error.message,
    });
    return sendServerError(
      res,
      "An error occurred while marking the notification as read"
    );
  }
};

module.exports = {
  getNotifications,
  markNotificationRead,
};
