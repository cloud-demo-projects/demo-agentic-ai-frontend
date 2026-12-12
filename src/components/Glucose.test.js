import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { getReadings, saveReading } from "../api/glucoseApi";
import Glucose from "./Glucose";
import { getMealHistory } from "../api/mealApi";

jest.mock("../api/mealApi");
jest.mock("../api/glucoseApi");
const user = { id:"user", display_name:"Alex" };
const meal = { mealId:"meal", type:"Lunch", meal:"Rice" };
const row = { id:"r", mealId:"meal", value:99, unit:"mg/dL", context:"post-meal", recordedAt:"2025-01-03T10:15:00Z" };

beforeEach(() => {
  jest.resetAllMocks();
  getMealHistory.mockResolvedValue({ meals:[meal], hasMore:false });
  getReadings.mockResolvedValue({readings:[], hasMore:false});
});

test.each(["5.5", "5,5"])("linked mmol/L entry %s converts display units", async value => {
  render(<Glucose user={user} meal={meal} />);
  await screen.findByText(/No readings saved/);
  getReadings.mockResolvedValue({readings:[row],hasMore:false});
  saveReading.mockResolvedValue(row);
  fireEvent.change(screen.getByLabelText("Entry unit"),{target:{value:"mmol/L"}});
  fireEvent.change(screen.getByLabelText("Glucose value"),{target:{value}});
  fireEvent.click(screen.getByText("Save reading"));
  await screen.findByText("Reading saved.");
  expect(saveReading).toHaveBeenCalledWith(user.id,expect.objectContaining({
    value:5.5,unit:"mmol/L",context:"post-meal",mealId:"meal"
  }));
  expect(screen.getByText((5.5).toLocaleString() + " mmol/L")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Display unit"),{target:{value:"mg/dL"}});
  expect(screen.getByText("99 mg/dL")).toBeInTheDocument();
  expect(getReadings).toHaveBeenCalledWith("user",expect.objectContaining({mealId:"meal"}));
});

test("optionally links a reading to an older meal and clears the link after saving", async () => {
  getMealHistory.mockResolvedValueOnce({meals:[{...meal, mealId:"new", meal:"Soup"}], hasMore:true});
  saveReading.mockResolvedValue({...row, context:"pre-meal"});
  render(<Glucose user={user} />);
  const picker = screen.getByLabelText(/Link to meal/);
  expect(picker).toHaveValue("");
  fireEvent.click(await screen.findByText("Load older meals"));
  await screen.findByRole("option", {name:/Rice/});
  fireEvent.change(picker,{target:{value:"meal"}});
  expect(screen.queryByRole("option",{name:"Fasting"})).toBeNull();
  fireEvent.change(screen.getByLabelText("Context"),{target:{value:"pre-meal"}});
  fireEvent.change(screen.getByLabelText("Glucose value"),{target:{value:"99"}});
  fireEvent.click(screen.getByText("Save reading"));
  await screen.findByText("Reading saved.");
  expect(saveReading).toHaveBeenCalledWith(user.id,expect.objectContaining({mealId:"meal",context:"pre-meal"}));
  expect(picker).toHaveValue("");
  expect(screen.getByLabelText("Context")).toHaveValue("other");
});

test("clears the value on a unit change and handles a failed standalone save", async () => {
  getMealHistory.mockRejectedValue(new Error("offline"));
  render(<Glucose user={user} />);
  await screen.findByText(/No readings saved/);
  const input = screen.getByLabelText("Glucose value");
  fireEvent.change(input,{target:{value:"100"}});
  fireEvent.change(screen.getByLabelText("Entry unit"),{target:{value:"mmol/L"}});
  expect(input).toHaveValue("");
  fireEvent.change(input,{target:{value:"5"}});
  fireEvent.change(screen.getByLabelText("Context"),{target:{value:"fasting"}});
  saveReading.mockRejectedValue(new Error("offline"));
  fireEvent.click(screen.getByText("Save reading"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Refresh readings");
  expect(saveReading).toHaveBeenCalledWith("user",expect.objectContaining({mealId:null,context:"fasting"}));
  expect(input).toHaveValue("5");
});

test("prompts for a profile without making requests", () => {
  render(<Glucose />);
  expect(screen.getByText(/Select a profile/)).toBeInTheDocument();
  expect(getReadings).not.toHaveBeenCalled();
});

test("history pagination and refresh", async () => {
  getReadings.mockResolvedValueOnce({readings:[row],hasMore:true});
  render(<Glucose user={user} />);
  fireEvent.click(await screen.findByText("Older readings"));
  await waitFor(()=>expect(screen.queryByText("Older readings")).not.toBeInTheDocument());
  expect(getReadings).toHaveBeenLastCalledWith("user",expect.objectContaining({offset:1}));
  fireEvent.click(screen.getByText("Refresh readings"));
  await screen.findByText(/No readings saved/);
});
