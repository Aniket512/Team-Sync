const mongoose = require("mongoose");

const excalidrawSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      // One whiteboard document per project
      unique: true,
      required: true,
    },
    // Full Excalidraw element array (including isDeleted tombstones)
    elements: {
      type: Array,
      default: [],
    },
    // BinaryFiles map keyed by file id (images / embeds). Mixed keeps nested keys.
    files: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Excalidraw", excalidrawSchema);
