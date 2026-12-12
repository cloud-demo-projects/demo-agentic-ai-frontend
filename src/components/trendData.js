import { getMealHistory } from "../api/mealApi";

const scores = new Map([["low", 1], ["medium", 2], ["high", 3]]);

export function dayStart(date, offset = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}

// The history API returns newest first. Include the preceding comparison period.
export async function fetchTrendMeals(userId, since, signal) {
  const meals = new Map();
  let offset = 0;
  while (!signal.aborted) {
    const page = await getMealHistory(userId, { limit: 100, offset, signal });
    let reachedStart = false;
    for (const meal of page.meals) {
      if (!meal.timestamp) continue;
      const time = Date.parse(meal.timestamp);
      if (time < since.getTime()) reachedStart = true;
      if (time >= since.getTime()) meals.set(meal.mealId, meal);
    }
    if (!page.hasMore || reachedStart) break;
    if (!page.meals.length) throw new Error("Missing history page");
    offset += page.meals.length;
  }
  return [...meals.values()];
}

const average = (sum, count) => count ? sum / count : null;

export function summarize(meals, today, range) {
  const days = Array.from({ length: range }, (_, index) => ({
    date: dayStart(today, index + 1 - range), total: 0, scored: 0, sum: 0,
  }));
  const dates = new Map(days.map(day => [day.date.getTime(), day]));
  const start = days[0].date;
  const previousStart = dayStart(start, -range);
  const categories = new Map();
  const levels = { low: 0, medium: 0, high: 0 };
  let total = 0, scored = 0, sum = 0, priorSum = 0, priorCount = 0;
  for (const meal of meals) {
    if (!meal.timestamp) continue;
    const date = new Date(meal.timestamp);
    const level = meal.analysis?.glycemicImpact?.trim().toLowerCase();
    const score = scores.get(level);
    if (date >= previousStart && date < start && score) {
      priorSum += score;
      priorCount++;
    }
    const day = dates.get(dayStart(date).getTime());
    if (!day) continue;
    day.total++;
    total++;
    if (!score) continue;
    scored++;
    sum += score;
    day.scored++;
    day.sum += score;
    levels[level]++;
    const name = meal.mealType?.trim().toLowerCase() || "unspecified";
    const category = categories.get(name) || { name, sum: 0, count: 0 };
    category.sum += score;
    category.count++;
    categories.set(name, category);
  }
  return {
    days: days.map(day => ({ ...day, average: average(day.sum, day.scored) })),
    categories: [...categories.values()].map(item => ({ ...item, average: item.sum / item.count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    total, scored, levels, average: average(sum, scored),
    priorAverage: average(priorSum, priorCount), priorCount,
  };
}
