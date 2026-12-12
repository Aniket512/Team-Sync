const { Server } = require("socket.io");
const Redis = require("ioredis");
const { createAdapter } = require("@socket.io/redis-adapter");
const jwt = require("jsonwebtoken");
const logger = require("./utils/logger");
const Excalidraw = require("./models/Excalidraw");
const Notification = require("./models/Notification");
const {
  reconcileExcalidrawElements,
} = require("./utils/excalidrawReconcile");
const { assertProjectMember } = require("./utils/projectAccess");

/**
 * Socket server — Redis is required for presence + multi-instance fan-out.
 *
 * Clients:
 *   redisClient  -> presence keys + notification targeting
 *   pubClient    -> Socket.IO Redis adapter publish
 *   subClient    -> Socket.IO Redis adapter subscribe
 *
 * Presence keys:
 *   userSockets:{userId}                    -> all sockets for a user
 *   projectUsers:{projectId}                -> online user ids in a project
 *   projectUserSockets:{projectId}:{userId} -> that user's sockets in a project
 *   socketMeta:{socketId}                   -> { userId, projectId } for cleanup
 */
// Kept at module scope so HTTP controllers can push realtime notifications.
let ioRef = null;
let redisClientRef = null;

const MAX_ELEMENTS = 5000;
const MAX_FILE_KEYS = 200;
const PRESENCE_TTL_SECONDS = 60 * 60 * 24;

// Realtime notification fan-out used after DB writes in controllers.
const emitNotificationToUser = async (notification) => {
  if (!notification?.userId || !ioRef || !redisClientRef) return;
  if (redisClientRef.status !== "ready") return;

  try {
    const targetUserId = String(notification.userId);
    const socketIds = await redisClientRef.smembers(
      `userSockets:${targetUserId}`
    );
    for (const socketId of socketIds) {
      ioRef.to(socketId).emit("notification", { notification });
    }
  } catch (error) {
    logger.error("Failed to emit notification", { message: error.message });
  }
};

const createSocketServer = async (server, clientOrigin, redisUrl) => {
  if (!redisUrl) {
    throw new Error(
      "REDIS_URL is required. Presence and realtime sockets depend on Redis."
    );
  }
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is required for socket authentication.");
  }

  const io = new Server(server, {
    cors: {
      origin: clientOrigin,
      credentials: true,
      transports: ["websocket", "polling"],
      methods: ["GET", "POST"],
    },
    pingInterval: 25000,
    pingTimeout: 20000,
    // Caps oversized whiteboard payloads before they hit app logic.
    maxHttpBufferSize: 1e6,
  });

  ioRef = io;

  // Same JWT as HTTP routes. Socket identity always comes from the token,
  // never from client-supplied userId values in events.
  io.use((socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token;
      const header = socket.handshake.headers?.authorization;
      let token = typeof authToken === "string" ? authToken : null;

      if (
        !token &&
        typeof header === "string" &&
        header.startsWith("Bearer ")
      ) {
        token = header.slice(7);
      }

      if (!token) {
        return next(new Error("Unauthorized: No token provided"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
      socket.userId = String(decoded._id);
      return next();
    } catch (err) {
      return next(new Error("Unauthorized: Invalid token"));
    }
  });

  const redisClient = new Redis(redisUrl, { lazyConnect: true });
  const pubClient = redisClient.duplicate({ lazyConnect: true });
  const subClient = redisClient.duplicate({ lazyConnect: true });
  redisClientRef = redisClient;

  // Track socket ids owned by THIS process (for pruning dead local connections)
  const localSocketIds = new Set();
  const isRedisReady = () => redisClient.status === "ready";

  const initializeRedis = async () => {
    await Promise.all([
      redisClient.connect(),
      pubClient.connect(),
      subClient.connect(),
    ]);
    io.adapter(createAdapter(pubClient, subClient));
    logger.info("Socket.io Redis adapter enabled.");
  };

  const isSocketAlive = (socketId) => Boolean(io.sockets.sockets.get(socketId));

  // Keep socket event handlers simple: true means access allowed, false means ignore.
  const assertMembership = async (userId, projectId) => {
    try {
      await assertProjectMember(projectId, userId);
      return true;
    } catch (_) {
      return false;
    }
  };

  /** Online users for a project; prune sockets whose meta was already cleared */
  const getProjectUsers = async (projectId) => {
    if (!isRedisReady()) return [];

    const userIds = await redisClient.smembers(`projectUsers:${projectId}`);
    const online = [];

    for (const userId of userIds) {
      const socketIds = await redisClient.smembers(
        `projectUserSockets:${projectId}:${userId}`
      );
      let aliveCount = 0;

      for (const socketId of socketIds) {
        const meta = await redisClient.get(`socketMeta:${socketId}`);
        if (!meta) {
          await redisClient.srem(
            `projectUserSockets:${projectId}:${userId}`,
            socketId
          );
          await redisClient.srem(`userSockets:${userId}`, socketId);
          continue;
        }

        // If this process owned the socket and it is gone, clean Redis now.
        if (localSocketIds.has(socketId) && !isSocketAlive(socketId)) {
          try {
            const parsed = JSON.parse(meta);
            await Promise.all([
              redisClient.srem(`userSockets:${parsed.userId}`, socketId),
              redisClient.srem(
                `projectUserSockets:${parsed.projectId}:${parsed.userId}`,
                socketId
              ),
              redisClient.del(`socketMeta:${socketId}`),
            ]);
          } catch (_) {
            await redisClient.del(`socketMeta:${socketId}`);
          }
          localSocketIds.delete(socketId);
          continue;
        }

        aliveCount += 1;
      }

      if (aliveCount === 0) {
        await redisClient.srem(`projectUsers:${projectId}`, userId);
      } else {
        online.push({
          userId: String(userId),
          projectId: String(projectId),
        });
      }
    }

    return online;
  };

  const addSocketToUser = async (userId, socketId, projectId) => {
    const uid = String(userId);
    const pid = String(projectId);

    localSocketIds.add(socketId);
    await Promise.all([
      redisClient.sadd(`userSockets:${uid}`, socketId),
      redisClient.sadd(`projectUserSockets:${pid}:${uid}`, socketId),
      redisClient.sadd(`projectUsers:${pid}`, uid),
      redisClient.set(
        `socketMeta:${socketId}`,
        JSON.stringify({ userId: uid, projectId: pid }),
        "EX",
        PRESENCE_TTL_SECONDS
      ),
    ]);
  };

  const removeSocketFromUser = async (socketId) => {
    localSocketIds.delete(socketId);

    const metaString = await redisClient.get(`socketMeta:${socketId}`);
    if (!metaString) return null;

    const { userId, projectId } = JSON.parse(metaString);
    await Promise.all([
      redisClient.srem(`userSockets:${userId}`, socketId),
      redisClient.srem(`projectUserSockets:${projectId}:${userId}`, socketId),
      redisClient.del(`socketMeta:${socketId}`),
    ]);

    const remainingSockets = await redisClient.scard(
      `projectUserSockets:${projectId}:${userId}`
    );
    if (remainingSockets === 0) {
      await redisClient.srem(`projectUsers:${projectId}`, userId);
    }

    return { userId, projectId };
  };

  const broadcastPresence = async (projectId) => {
    if (!projectId) return;
    const projectUsers = await getProjectUsers(projectId);
    io.to(projectId).emit("get-users", projectUsers);
  };

  io.on("connection", (socket) => {
    localSocketIds.add(socket.id);
    const authenticatedUserId = socket.userId;

    socket.on("add-user", async (userId, projectId) => {
      if (!projectId) return;
      // Ignore client-supplied userId — always use JWT identity
      const uid = authenticatedUserId;
      const pid = String(projectId);

      if (!(await assertMembership(uid, pid))) return;

      const previous = await removeSocketFromUser(socket.id);
      if (previous?.projectId && previous.projectId !== pid) {
        socket.leave(previous.projectId);
        await broadcastPresence(previous.projectId);
      }

      socket.join(pid);
      await addSocketToUser(uid, socket.id, pid);
      await broadcastPresence(pid);
    });

    socket.on("leave-user", async () => {
      const meta = await removeSocketFromUser(socket.id);
      if (!meta) return;
      socket.leave(meta.projectId);
      await broadcastPresence(meta.projectId);
    });

    socket.on("request-users", async (projectId) => {
      if (!projectId) return;
      const pid = String(projectId);
      if (!(await assertMembership(authenticatedUserId, pid))) return;
      const projectUsers = await getProjectUsers(pid);
      socket.emit("get-users", projectUsers);
    });

    socket.on("typing-start", async (data) => {
      if (!data?.projectId) return;
      const pid = String(data.projectId);
      if (!(await assertMembership(authenticatedUserId, pid))) return;
      socket.to(pid).emit("typing-update", {
        userId: authenticatedUserId,
        name: data.name,
        isTyping: true,
      });
    });

    socket.on("typing-stop", async (data) => {
      if (!data?.projectId) return;
      const pid = String(data.projectId);
      if (!(await assertMembership(authenticatedUserId, pid))) return;
      socket.to(pid).emit("typing-update", {
        userId: authenticatedUserId,
        name: data.name,
        isTyping: false,
      });
    });

    socket.on("send-msg", async (data) => {
      if (!data?.projectId) return;
      const pid = String(data.projectId);
      if (!(await assertMembership(authenticatedUserId, pid))) return;
      socket.to(pid).emit("msg-receive", {
        ...data,
        projectId: pid,
        // Stamp the authenticated sender so client spoofing cannot change authorship.
        from: authenticatedUserId,
      });
    });

    socket.on("answer-survey", async (data) => {
      if (!data?.projectId) return;
      const pid = String(data.projectId);
      if (!(await assertMembership(authenticatedUserId, pid))) return;
      socket.to(pid).emit("survey-answer-receive", data);
    });

    socket.on("send-notification", async (notification) => {
      if (!notification?._id) return;
      try {
        const real = await Notification.findById(notification._id).lean();
        if (!real) return;
        if (real.projectId) {
          const allowed = await assertMembership(
            authenticatedUserId,
            real.projectId
          );
          if (!allowed) return;
        }
        // Re-broadcast only notifications that already exist in the DB.
        await emitNotificationToUser(real);
      } catch (error) {
        logger.error("Failed send-notification", { message: error.message });
      }
    });

    socket.on("join-room", async (projectId) => {
      if (!projectId) return;
      const pid = String(projectId);
      if (!(await assertMembership(authenticatedUserId, pid))) return;

      socket.join(pid);
      try {
        await Excalidraw.findOneAndUpdate(
          { projectId: pid },
          { $setOnInsert: { elements: [], files: {} } },
          { upsert: true, new: true }
        );
      } catch (error) {
        logger.error("Failed to initialize Excalidraw room", {
          message: error.message,
        });
      }
    });

    // socket.to = everyone in the room EXCEPT the sender (avoids echo loop).
    // io.to would bounce the scene back to the drawer and re-trigger onChange.
    socket.on("send-data", async (data) => {
      if (!data?.projectId || !Array.isArray(data.elements)) return;
      const pid = String(data.projectId);
      if (!(await assertMembership(authenticatedUserId, pid))) return;
      if (data.elements.length > MAX_ELEMENTS) return;

      socket.to(pid).emit("receive-data", {
        projectId: pid,
        elements: data.elements,
        files: data.files || undefined,
      });
    });

    socket.on("save-draw", async (data) => {
      if (!data?.projectId || !Array.isArray(data.elements)) return;
      const pid = String(data.projectId);
      if (!(await assertMembership(authenticatedUserId, pid))) return;
      if (data.elements.length > MAX_ELEMENTS) return;

      try {
        const existing = await Excalidraw.findOne({ projectId: pid });
        // Merge by element id + version so concurrent drawers do not wipe each other
        const mergedElements = reconcileExcalidrawElements(
          existing?.elements || [],
          data.elements
        );

        // Merge file maps; keep orphans rather than dropping remote images
        const existingFiles =
          existing?.files && typeof existing.files === "object"
            ? existing.files
            : {};
        const incomingFiles =
          data.files && typeof data.files === "object" ? data.files : {};

        const mergedFiles = { ...existingFiles };
        for (const [key, value] of Object.entries(incomingFiles)) {
          // Prevent unbounded file-map growth from large / malicious payloads.
          if (Object.keys(mergedFiles).length >= MAX_FILE_KEYS) break;
          mergedFiles[key] = value;
        }

        await Excalidraw.findOneAndUpdate(
          { projectId: pid },
          {
            elements: mergedElements.slice(0, MAX_ELEMENTS),
            files: mergedFiles,
          },
          { upsert: true }
        );
      } catch (error) {
        logger.error("Failed to save Excalidraw data", {
          message: error.message,
        });
      }
    });

    socket.on("disconnect", async () => {
      const meta = await removeSocketFromUser(socket.id);
      if (!meta) return;
      await broadcastPresence(meta.projectId);
    });
  });

  try {
    await initializeRedis();
  } catch (error) {
    logger.error("Failed to connect Redis for sockets", {
      message: error.message,
    });
    throw error;
  }

  return io;
};

module.exports = {
  createSocketServer,
  emitNotificationToUser,
};
