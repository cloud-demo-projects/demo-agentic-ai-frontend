import axios from "axios";

export class ApiError extends Error {
  constructor(message, status = null, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

const apiClient = axios.create({
  baseURL: process.env.REACT_APP_API_URL?.trim().replace(/\/+$/, "") || "/api",
  timeout: 90000,
  headers: { Accept: "application/json" },
});

apiClient.interceptors.response.use(
  ({ data, status }) => {
    // A misconfigured SPA proxy can return index.html with HTTP 200.
    if (!data || typeof data !== "object") {
      throw new ApiError("Expected a JSON response from the API.", status, "INVALID_RESPONSE");
    }
    return data;
  },
  (error) => {
    if (axios.isCancel(error)) throw error;
    const { response, code } = error;
    const message = response?.data?.error;
    if (response) {
      throw new ApiError(
        typeof message === "string" && message ? message : `Request failed (HTTP ${response.status}).`,
        response.status, code
      );
    }
    const timeout = code === "ECONNABORTED" || code === "ETIMEDOUT";
    throw new ApiError(timeout ? "The API request timed out." : "Could not reach the API.", null, code);
  }
);

export default apiClient;
