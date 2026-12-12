import { fireEvent, render, screen } from "@testing-library/react";
import MealPlanner from "./MealPlanner";
import { getFoodPatterns } from "../api/foodApi";
import { getMealHistory, suggestMeal } from "../api/mealApi";
import { getReadings } from "../api/glucoseApi";

jest.mock("../api/foodApi");
jest.mock("../api/mealApi");
jest.mock("../api/glucoseApi");

const user = {id:"a", display_name:"Alex"};
const request = "suggest me low carb lunch rich in protien";
const suggestion = {mealType:"Lunch", meal:"Tofu salad", preparation:"Toss together.", reason:"You often log tofu."};
beforeEach(() => {
  jest.resetAllMocks();
  getMealHistory.mockResolvedValue({meals:[]});
  getFoodPatterns.mockResolvedValue([]);
  getReadings.mockResolvedValue({readings:[]});
});

function ask() {
  fireEvent.change(screen.getByLabelText(/What would you like/),{target:{value:request}});
  fireEvent.click(screen.getByText("Suggest a meal"));
}

test("shows suggestions alongside journal ideas without daily plan controls", async () => {
  suggestMeal.mockResolvedValue({suggestion, mealCount:3, foodCount:2});
  render(<MealPlanner user={user} />);
  ask();
  await screen.findByText(suggestion.reason);
  expect(suggestMeal).toHaveBeenCalledWith("a",request,expect.any(AbortSignal));
  expect(screen.getByText(suggestion.meal)).toBeInTheDocument();
  expect(screen.getByText("Ideas from your journal")).toBeInTheDocument();
  expect(screen.queryByText("Your day")).toBeNull();
  expect(screen.queryByText("Add to lunch")).toBeNull();
});

test("profile switch cancels the pending suggestion and clears the draft", async () => {
  suggestMeal.mockReturnValue(new Promise(()=>{}));
  const view = render(<MealPlanner user={user} />);
  ask();
  const signal = suggestMeal.mock.calls[0][2];
  view.rerender(<MealPlanner user={{id:"b",display_name:"Sam"}} />);
  await screen.findByText(/Start your meal journal/);
  expect(signal.aborted).toBe(true);
  expect(screen.getByLabelText(/What would you like/)).toHaveValue("");
});

test("retry preserves the request and identifies an empty history", async () => {
  suggestMeal.mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValue({
    suggestion:{...suggestion,reason:"Fits your request."},mealCount:0,foodCount:0});
  render(<MealPlanner user={user} />);
  ask();
  await screen.findByText("Unavailable");
  fireEvent.click(screen.getByText("Suggest a meal"));
  await screen.findByText(/No history yet/);
});
