import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { getUsers, registerUser } from "./api/userApi";

import { getMealHistory, logMeal } from "./api/mealApi";

jest.mock("./api/mealApi");
jest.mock("./api/userApi");

const one = { id: "1", display_name: "Alex", email: "alex@example.com" };
const two = { id: "2", display_name: null, email: "sam@example.com" };
const picker = () => screen.getByRole("combobox", { name: "Active profile" });

beforeEach(() => {
  jest.resetAllMocks();
  sessionStorage.clear();
  getMealHistory.mockResolvedValue({ meals: [], hasMore: false });
  getUsers.mockResolvedValue([one, two]);
});

function submit() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: two.email } });
  fireEvent.click(screen.getByText("Create profile"));
}

test("renders the health app and restores a validated selection after reload", async () => {
  const view = render(<App />);
  expect(screen.getByRole("heading", { name: /Your dashboard/i })).toBeInTheDocument();
  await screen.findByText(two.email);
  expect(picker()).toHaveValue("");
  fireEvent.change(picker(), { target: { value: one.id } });
  fireEvent.change(picker(), { target: { value: two.id } });
  view.unmount();
  render(<App />);
  await waitFor(() => expect(picker()).toHaveValue(two.id));
  getUsers.mockResolvedValue([one]);
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => expect(picker()).toHaveValue(""));
});

test("registers on an empty list and selects the new ID", async () => {
  getUsers.mockResolvedValueOnce([]);
  registerUser.mockResolvedValue({ email: two.email });
  render(<App />);
  await screen.findByText("Create profile");
  submit();
  await screen.findByText("Profile created and selected.");
  expect(registerUser).toHaveBeenCalledWith({ email: two.email, displayName: "" });
  expect(picker()).toHaveValue(two.id);
});

test("handles duplicate email without losing the selection", async () => {
  registerUser.mockRejectedValue({ status: 409 });
  render(<App />);
  await screen.findByText(two.email);
  fireEvent.change(picker(), { target: { value: one.id } });
  fireEvent.click(screen.getByText("New profile"));
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("already registered");
  expect(picker()).toHaveValue(one.id);
});

test("refresh retries selection without posting a second time", async () => {
  getUsers.mockResolvedValueOnce([one]).mockRejectedValueOnce(new Error("offline"));
  registerUser.mockResolvedValue({ email: two.email });
  render(<App />);
  await screen.findByText(/Alex/);
  fireEvent.click(screen.getByText("New profile"));
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("Profile saved");
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => expect(picker()).toHaveValue(two.id));
  expect(registerUser).toHaveBeenCalledTimes(1);
});

test("allows recovery from an initial connection error", async () => {
  getUsers.mockRejectedValueOnce(new Error("offline"));
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load profiles");
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  await screen.findByText(two.email);
  expect(picker()).toBeEnabled();
});

test("logs a meal for the selected profile and isolates its journal", async () => {
  logMeal.mockResolvedValue({ mealId: "m", status: "completed", coaching: {
    nextStep: "Try a new preparation", reason: "Your meal average", disclaimer: "AI estimate"
  }});
  render(<App />);
  await screen.findByText(two.email);
  fireEvent.click(screen.getByText("Log a meal"));
  expect(screen.getByText(/Select or create/)).toBeInTheDocument();
  fireEvent.change(picker(), { target: { value: one.id } });
  fireEvent.click(screen.getByText("Log a meal"));
  fireEvent.change(screen.getByLabelText("Meal type"), {target: {value:"Lunch"}});
  fireEvent.change(screen.getByLabelText("What did you eat?"), {target: {value:"Rice and beans"}});
  fireEvent.click(screen.getByText("Save & analyze"));
  await screen.findByText("Your meal average");
  expect(logMeal).toHaveBeenCalledWith({userId:"1", mealText:"Rice and beans", mealType:"lunch"});
  fireEvent.change(picker(), { target: { value: two.id } });
  expect(screen.queryByText("Your meal average")).not.toBeInTheDocument();
  fireEvent.change(picker(), { target: { value: one.id } });
  await waitFor(() => expect(screen.queryByText("Loading saved meals…")).not.toBeInTheDocument());
  expect(screen.getByText("Your meal average")).toBeInTheDocument();
});

test("shows the trends empty state and opens Meal Ideas", async () => {
  render(<App />);
  await screen.findByText(two.email);
  fireEvent.click(screen.getByText("Trends"));
  expect(screen.getByText(/Select a profile above to see meal trends/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Meal Ideas" }));
  expect(screen.getByRole("heading", { name: "Meal Ideas" })).toBeInTheDocument();
  expect(screen.queryByText("Analyze Photo")).not.toBeInTheDocument();
});

test.each([
  ["analysis_unavailable", "ai_response", "could not be validated"],
  ["processing_incomplete", "analysis_storage", "database did not confirm"],
  ["processing_incomplete", "food_patterns", "food pattern update"]
])("explains %s at %s without duplicate saves", async (status, issue, expected) => {
  logMeal.mockResolvedValue({ mealId: "saved", status, issue });
  render(<App />);
  await screen.findByText(two.email);
  fireEvent.change(picker(), { target: { value: one.id } });
  fireEvent.click(screen.getByText("Log a meal"));
  fireEvent.change(screen.getByLabelText("What did you eat?"), { target: { value: "Brown rice" } });
  fireEvent.click(screen.getByText("Save & analyze"));
  const notice = await screen.findByRole("status");
  expect(notice).toHaveTextContent(expected);
  expect(notice).toHaveTextContent("No need to log it again");
  expect(logMeal).toHaveBeenCalledTimes(1);
});

test("loads saved meals after reload, adds older meals and switches profiles", async () => {
  const first = { mealId: "m1", meal: "Lentil soup", type: "Lunch", fromHistory: true,
    status: "completed", timestamp: "2026-02-01T10:00:00Z", analysis: { macros: { protein: "16 g" } } };
  const older = { ...first, mealId: "m2", meal: "Bread", timestamp: "2026-01-01T08:00:00Z" };
  getMealHistory.mockResolvedValueOnce({ meals: [first], hasMore: true })
    .mockResolvedValueOnce({ meals: [first], hasMore: true })
    .mockResolvedValueOnce({ meals: [older], hasMore: false });
  const view = render(<App />);
  await screen.findByText(two.email);
  fireEvent.change(picker(), { target: { value: one.id } });
  await screen.findByText("Lentil soup");
  view.unmount();
  render(<App />);
  await screen.findByText("16 g");
  fireEvent.click(screen.getByText("Load older meals"));
  await screen.findByRole("option", {name: /Bread/});
  expect(getMealHistory).toHaveBeenLastCalledWith(one.id, expect.objectContaining({offset: 1}));
  fireEvent.change(screen.getByRole("combobox", { name: /Meal journal/ }), {target:{value:"m2"}});
  expect(screen.getByText("Bread")).toBeInTheDocument();
  fireEvent.change(picker(), {target: {value:two.id}});
  await screen.findByText("No saved meals yet");
  expect(screen.queryByText("Bread")).not.toBeInTheDocument();
  expect(logMeal).not.toHaveBeenCalled();
});

test("retries history failures without resubmitting meals", async () => {
  getMealHistory.mockRejectedValueOnce(new Error("offline"));
  render(<App />);
  await screen.findByText(two.email);
  fireEvent.change(picker(), { target: { value: one.id } });
  fireEvent.click(await screen.findByText("Retry history"));
  await screen.findByText("No saved meals yet");
  expect(logMeal).not.toHaveBeenCalled();
});
