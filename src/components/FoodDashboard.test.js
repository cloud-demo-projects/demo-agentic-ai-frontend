import { fireEvent, render, screen } from "@testing-library/react";
import { getFoodPatterns } from "../api/foodApi";
import FoodDashboard from "./FoodDashboard";

jest.mock("../api/foodApi");
const profile = { id: "profile" };

beforeEach(() => jest.resetAllMocks());

test("requires a selected profile before loading foods", () => {
  render(<FoodDashboard />);
  expect(screen.getByText(/Select a profile/)).toBeInTheDocument();
  expect(getFoodPatterns).not.toHaveBeenCalled();
});

test("supports sorting, repeat filtering and searching", async () => {
  getFoodPatterns.mockResolvedValue([
    { name:"rice", mealCount:1, averageImpact:9 },
    { name:"apple", mealCount:4, averageImpact:1.25 }
  ]);
  render(<FoodDashboard user={profile} />);
  await screen.findByText("apple");
  expect(screen.getByText("9 / 10")).toBeInTheDocument();
  expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("apple");
  fireEvent.change(screen.getByRole("combobox"), {target:{value:"higher"}});
  expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("rice");
  fireEvent.click(screen.getByRole("checkbox"));
  expect(screen.queryByText("rice")).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole("searchbox"), {target:{value:"RICE"}});
  fireEvent.click(screen.getByText("Clear filters"));
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
});

test("can refresh after failure and navigate out of an empty dashboard", async () => {
  getFoodPatterns.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce([]);
  const overview = jest.fn();
  render(<FoodDashboard user={profile} onLog={overview} />);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByText("Refresh foods"));
  fireEvent.click(await screen.findByText("Log a meal"));
  expect(overview).toHaveBeenCalledTimes(1);
});
