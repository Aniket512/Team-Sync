import { io } from "socket.io-client";
import { BASE_URL } from "../api/urls";
import { getAccessToken } from "./auth";

export const socket = io(BASE_URL, {
  // Start with polling so environments that block WebSocket can still connect.
  transports: ["polling", "websocket"],
  withCredentials: true,
  autoConnect: false, // connect after we can attach the JWT
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 10000,
  path: "/socket.io",
  auth: { token: getAccessToken() || "" },
});

/** Connect only when a token is available */
export const connectSocket = () => {
  const token = getAccessToken();
  if (!token) return;
  socket.auth = { token };
  if (!socket.connected) {
    socket.connect();
  }
};

// Refresh the JWT before each reconnect so expired / old tokens are not reused.
socket.io.on("reconnect_attempt", () => {
  socket.auth = { token: getAccessToken() || "" };
});

/** Leave presence and disconnect (logout / page exit) */
export const disconnectSocket = () => {
  if (socket.connected) {
    socket.emit("leave-user");
    socket.disconnect();
  }
};

if (typeof window !== "undefined") {
  const leavePresence = () => {
    disconnectSocket();
  };

  window.addEventListener("beforeunload", leavePresence);
  window.addEventListener("pagehide", leavePresence);

  window.addEventListener("pageshow", (event) => {
    if (event.persisted || !socket.connected) {
      connectSocket();
    }
  });

  // Connect on load if already logged in
  connectSocket();
}
