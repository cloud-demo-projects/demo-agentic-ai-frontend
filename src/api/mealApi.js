import apiClient, { ApiError } from "./apiClient";

export async function logMeal({ userId, mealText, mealType }, { signal } = {}) {
  const type = mealType?.trim();
  const result = await apiClient.post("/meals", {
    userId, mealText: mealText.trim(), ...(type && { mealType: type }),
  }, { signal });

  // All three statuses represent a saved meal. Never auto-retry a POST.
  if (!result.mealId || !["completed", "analysis_unavailable", "processing_incomplete"].includes(result.status)) {
    throw new ApiError("Unexpected response from the meal service.", 200, "INVALID_RESPONSE");
  }
  return result;
}
