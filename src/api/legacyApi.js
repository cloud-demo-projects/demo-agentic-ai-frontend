// These endpoints belong to the original Health Strategist service.
import apiClient from "./apiClient";

export const generateMealPlan = (goal) => apiClient.post("/generate_meal_plan", { goal });

export function analyzePhoto(file) {
  const form = new FormData();
  form.append("file", file);
  return apiClient.post("/analyze_photo", form);
}

export const getStatus = () => apiClient.get("/status");
