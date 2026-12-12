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

export async function getMealHistory(userId, { limit = 20, offset = 0, signal } = {}) {
  const page = await apiClient.get("/users/" + encodeURIComponent(userId) + "/meals", {
    params: { limit, offset }, signal,
  });
  if (!Array.isArray(page.meals) || typeof page.hasMore !== "boolean" ||
      page.meals.some(meal => !meal?.mealId || meal.userId !== userId)) {
    throw new ApiError("Invalid history for this profile.", 200, "INVALID_RESPONSE");
  }
  return {
    hasMore: page.hasMore,
    meals: page.meals.map(meal => ({
      ...meal,
      type: meal.mealType ? meal.mealType[0].toUpperCase() + meal.mealType.slice(1) : "Meal",
      fromHistory: true,
    })),
  };
}

export async function analyzePhoto(file, { signal } = {}) {
  const form = new FormData();
  form.append("file", file);
  const result = await apiClient.post("/analyze_photo", form, { signal });
  if (!result.mealText || !result.analysis?.macros) {
    throw new ApiError("Unexpected photo analysis response.", 200, "INVALID_RESPONSE");
  }
  return result;
}

export async function suggestMeal(userId, request, signal) {
  const data = await apiClient.post("/users/" + encodeURIComponent(userId) + "/meal-suggestions",
    { request: request.trim() }, { signal });
  const idea = data.suggestion;
  if (data.userId !== userId || !["Breakfast", "Lunch", "Dinner", "Snack"].includes(idea?.mealType) ||
      ![idea.meal, idea.reason, idea.preparation].every(value => typeof value === "string" && value.trim())) {
    throw new ApiError("Unexpected meal suggestion.", 200, "INVALID_RESPONSE");
  }
  return data;
}
