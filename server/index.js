require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const logger = require("./utils/logger");
const { errorHandler, AppError } = require("./utils/errorHandler");
const { authRouter } = require("./routes/auth.routes");
const { router } = require("./routes/routes");
const { validateSession } = require("./middlewares/validateSession");
const { createSocketServer } = require("./socket.service");

const app = express();

// Fail fast if required production secrets are missing
const requiredEnv = ["MONGO_URL", "JWT_SECRET", "REDIS_URL"];
const missing = requiredEnv.filter((key) => !process.env[key]);
if (missing.length > 0) {
  logger.error(`Missing required environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN = process.env.ORIGIN || "http://localhost:3000";

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "DELETE", "UPDATE", "PUT", "PATCH", "OPTIONS"],
  })
);

app.use("/auth", authRouter);
app.use("/api", validateSession, router);

// 404 + error handlers before listen so every request is covered
app.use((req, res, next) => {
  next(new AppError(`Route ${req.originalUrl} not found`, 404));
});
app.use(errorHandler);

const start = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL);
    logger.info("Database connection successful");

    const server = app.listen(PORT, () =>
      logger.info(`Server started on ${PORT}`)
    );

    await createSocketServer(server, CLIENT_ORIGIN, process.env.REDIS_URL);
    logger.info("Socket server ready");
  } catch (error) {
    logger.error("Failed to start server", { message: error.message });
    process.exit(1);
  }
};

start();
