import apiClient, { ApiError } from "./apiClient";

export async function getFoodPatterns(userId, { signal } = {}) {
  const result = await apiClient.get("/users/" + encodeURIComponent(userId) + "/food-patterns", { signal });
  if (result.userId !== userId || !Array.isArray(result.foods)) {
    throw new ApiError("Invalid food patterns for this profile.", 200, "INVALID_RESPONSE");
  }
  return result.foods;
}
