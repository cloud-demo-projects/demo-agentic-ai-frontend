import apiClient, { ApiError } from "./apiClient";

const path = userId => "/users/" + encodeURIComponent(userId) + "/glucose-readings";

export function saveReading(userId, reading) {
  return apiClient.post(path(userId), reading);
}

export async function getReadings(userId, { mealId, offset, limit = 20, signal }) {
  const data = await apiClient.get(path(userId), { params: { mealId, offset, limit }, signal });
  if (data.userId !== userId || !Array.isArray(data.readings) ||
      data.readings.some(row => row.unit !== "mg/dL" || (mealId && row.mealId !== mealId))) {
    throw new ApiError("Unexpected glucose history.", 200, "INVALID_RESPONSE");
  }
  return data;
}
