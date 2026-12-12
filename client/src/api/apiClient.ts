import axios from "axios";
import {
  getAccessToken,
  isUserLoggedIn,
  setUserLoggedOut,
} from "../configs/auth";
import { API_URL } from "./urls";

const handleUnauthorizedError = (error: unknown) => {
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  if (status === 401) {
    if (isUserLoggedIn()) {
      setUserLoggedOut();
    }
    // Avoid a redirect loop if 401 happens on the login page itself
    if (window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
  }
  return Promise.reject(error);
};

const addAuthHeader = (config: any) => {
  const token = getAccessToken();

  if (token) {
    config.headers = {
      ...config.headers,
      Authorization: `Bearer ${token}`,
    };
  }

  return config;
};

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(addAuthHeader, (error) =>
  Promise.reject(error)
);
apiClient.interceptors.response.use(
  (response) => response,
  handleUnauthorizedError
);

export default apiClient;
