import { fireEvent, render, screen } from "@testing-library/react";
import MealReview from "./MealReview";

const lunch = {
  mealId: "l", type: "Lunch", meal: "Rice with chicken", status: "completed",
  analysis: {
    macros: { protein: "28 g", carbs: "30–40 g", fat: "9 g" },
    predictedSpike: "Moderate", glycemicImpact: "medium",
    foods: [{ name: "brown rice", glycemicImpact: "medium" }, { name: "chicken", glycemicImpact: "low" }],
    suggestions: ["Add a vegetable", "Try another grain"]
  },
  coaching: {
    currentScore: 2, nextStep: "Add a vegetable", reason: "Based on previous lunches",
    baseline: { mealType: "lunch", count: 3, comparison: "lower", average: 2.67 }
  },
  insights: ["Previous meal comparison"]
};
const snack = { mealId: "s", type: "Snack", meal: "Apple", status: "analysis_unavailable" };

function show(entries) {
  render(<MealReview entries={entries} mealMessage={entry => entry.status} />);
}

test("shows macros, food estimates and coaching without duplicating the next step", () => {
  show([lunch]);
  for (const text of ["28 g", "30–40 g", "9 g", "brown rice", "chicken", "Add a vegetable",
    "Try another grain", "Below your lunch average", "Previous meal comparison"]) {
    expect(screen.getByText(text)).toBeInTheDocument();
  }
  expect(screen.getByText(/Predicted glucose change/)).toHaveTextContent("Moderate");
});

test("switching meals updates the status and removes stale guidance", () => {
  show([snack, lunch]);
  const journal = screen.getByRole("combobox", { name: /Meal journal/ });
  expect(screen.getByRole("status")).toHaveTextContent("analysis_unavailable");
  fireEvent.change(journal, { target: { value: "l" } });
  expect(screen.getByText("28 g")).toBeInTheDocument();
  fireEvent.change(journal, { target: { value: "s" } });
  expect(screen.queryByText("28 g")).not.toBeInTheDocument();
  expect(screen.queryByText("Add a vegetable")).not.toBeInTheDocument();
  expect(screen.getByText(/No estimates/)).toBeInTheDocument();
});

test("retains available estimates after incomplete processing", () => {
  show([{ ...lunch, coaching: null, status: "processing_incomplete" }]);
  expect(screen.getByText("28 g")).toBeInTheDocument();
  expect(screen.getByText(/coaching is unavailable/)).toBeInTheDocument();
  expect(screen.queryByText(/Below your/)).not.toBeInTheDocument();
});
