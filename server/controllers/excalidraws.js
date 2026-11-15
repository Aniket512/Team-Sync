const Excalidraw = require("../models/Excalidraw");
const logger = require("../utils/logger");

/** Look up the whiteboard by projectId (not by document _id). */
const getExcalidraw = async (req, res) => {
  try {
    const projectId = req.query.projectId || req.body?.projectId;
    if (!projectId) {
      return res.status(400).json({
        message: "projectId is required",
      });
    }

    const excalidraw = await Excalidraw.findOne({ projectId });
    return res.status(200).json(excalidraw);
  } catch (err) {
    logger.error("Failed to fetch excalidraw", { message: err.message });
    return res.status(500).json({
      code: "INTERNAL SERVER ERROR",
      error: err.message,
      message: `An error occured while fetching the whiteboard.`,
    });
  }
};

module.exports = {
  getExcalidraw,
};
