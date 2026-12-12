const { OAuth2Client } = require("google-auth-library");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const bcrypt = require("bcrypt");
const logger = require("../utils/logger");

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const signAccessToken = (userId) => {
  return jwt.sign({ _id: userId }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRY || "7d",
  });
};

const login = async (req, res) => {
  const { credential } = req.body;

  if (!credential || typeof credential !== "string") {
    return res.status(400).json({
      message: "Google credential is required",
    });
  }

  if (!process.env.GOOGLE_CLIENT_ID) {
    logger.error("GOOGLE_CLIENT_ID is not configured");
    return res.status(500).json({ message: "Server misconfiguration" });
  }

  try {
    const response = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = response.getPayload();
    const { email_verified, email, name, picture } = payload || {};

    if (!email_verified || !email) {
      return res.status(400).json({
        message: "Google login failed. Try again",
      });
    }

    let user = await User.findOne({ email }).select(
      "_id email name image"
    );

    if (!user) {
      // Unused password for Google-only accounts (login is OAuth, not password)
      const generatedPassword = crypto.randomBytes(32).toString("hex");
      const password = await bcrypt.hash(generatedPassword, 10);
      user = await User.create({
        name: name || email,
        email,
        image: picture || "",
        password,
      });
    }

    const access_token = signAccessToken(user._id);
    return res.json({
      _id: user._id,
      access_token,
      email: user.email,
      name: user.name,
      image: user.image,
    });
  } catch (error) {
    logger.error("Failed Google login", { message: error.message });
    return res.status(500).json({
      message: "Internal Server Error",
    });
  }
};

module.exports = {
  login,
};
