const express = require("express");
const {
  sendInvitation,
  getInvitations,
  handleInvitation,
} = require("../controllers/invitations");
const { validateRequest } = require("../middlewares/validateRequest");
const {
  createInvitationSchema,
  handleInvitationSchema,
} = require("../validations");

const invitationRouter = express.Router();

invitationRouter.get("/", getInvitations);
invitationRouter.post(
  "/",
  validateRequest(createInvitationSchema),
  sendInvitation
);
invitationRouter.patch(
  "/:id",
  validateRequest(handleInvitationSchema),
  handleInvitation
);

module.exports = {
  invitationRouter,
};
