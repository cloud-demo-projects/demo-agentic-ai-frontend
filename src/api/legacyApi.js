// These endpoints belong to the original Health Strategist service.
import apiClient from "./apiClient";

export const generateMealPlan = (goal) => apiClient.post("/generate_meal_plan", { goal });

export const getStatus = () => apiClient.get("/status");
