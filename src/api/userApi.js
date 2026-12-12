import apiClient, { ApiError } from "./apiClient";

export function registerUser({ email, displayName }, { signal } = {}) {
  const name = displayName?.trim();
  return apiClient.post("/users", {
    email: email.trim(),
    ...(name && { displayName: name }),
  }, { signal });
}

export async function getUsers({ all = false, limit, offset, signal } = {}) {
  if (typeof all !== "boolean" || (all && (limit !== undefined || offset !== undefined))) {
    throw new ApiError("Use all=true separately from limit and offset.", null, "INVALID_PARAMS");
  }
  if ((limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > 100)) ||
      (offset !== undefined && (!Number.isInteger(offset) || offset < 0))) {
    throw new ApiError("Use an integer limit of 1–100 and a nonnegative integer offset.", null, "INVALID_PARAMS");
  }
  const users = await apiClient.get("/users", {
    params: all ? { all: true } : { limit, offset },
    signal,
  });
  if (!Array.isArray(users)) {
    throw new ApiError("Expected a user list.", 200, "INVALID_RESPONSE");
  }
  return users;
}
