import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { analyzePhoto, logMeal } from "../api/mealApi";
import { MealForm } from "./MealForm";
import PhotoUpload from "./PhotoUpload";

jest.mock("../api/mealApi");
const photo = new File(["test"], "meal.jpg", {type:"image/jpeg"});
const result = {mealText:"Brown rice and peas", analysis:{foods:[],macros:{protein:"5 g"},glycemicImpact:"medium"}};
const choose = file => fireEvent.change(screen.getByLabelText("Choose a photo"), {target:{files:[file]}});

beforeEach(() => {
  jest.resetAllMocks();
  URL.createObjectURL = jest.fn(() => "blob:test");
  URL.revokeObjectURL = jest.fn();
  analyzePhoto.mockResolvedValue(result);
});

test("validates the file before sending and releases the preview", async () => {
  render(<PhotoUpload />);
  choose(new File(["x"],"fake.txt",{type:"text/plain"}));
  expect(screen.getByRole("alert")).toHaveTextContent("JPEG");
  choose({type:"image/jpeg",size:9*1024*1024});
  expect(screen.getByRole("alert")).toHaveTextContent("8 MB");
  expect(analyzePhoto).not.toHaveBeenCalled();
  choose(photo);
  expect(screen.getByAltText("Selected meal")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Remove photo"));
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
});

test("reviews an estimate without saving or uploading twice", async () => {
  const review = jest.fn();
  render(<PhotoUpload onUse={review} />);
  choose(photo);
  fireEvent.click(screen.getByText("Analyze Photo"));
  await screen.findByText("5 g");
  fireEvent.click(screen.getByText("Review & log meal"));
  expect(review).toHaveBeenCalledWith(result.mealText);
  expect(logMeal).not.toHaveBeenCalled();
  expect(analyzePhoto).toHaveBeenCalledTimes(1);
});

test("analyzes within the meal form and saves only corrected text", async () => {
  const onSave = jest.fn();
  logMeal.mockResolvedValue({status:"completed",mealId:"m"});
  render(<MealForm user={{id:"u",email:"test@example.com"}} close={jest.fn()} onSave={onSave} />);
  fireEvent.click(screen.getByText("Upload Meal Photo"));
  choose(photo);
  fireEvent.click(screen.getByText("Analyze Photo"));
  fireEvent.click(await screen.findByText("Use this description"));
  expect(logMeal).not.toHaveBeenCalled();
  const field = screen.getByLabelText("What did you eat?");
  expect(field).toHaveValue(result.mealText);
  fireEvent.change(field, {target:{value:"Half a cup of rice"}});
  fireEvent.click(screen.getByText("Save & analyze"));
  expect(logMeal).toHaveBeenCalledWith({userId:"u",mealType:expect.any(String),mealText:"Half a cup of rice"});
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
});

test("shows backend errors and lets the user retry", async () => {
  analyzePhoto.mockRejectedValueOnce(new Error("No meal found"));
  render(<PhotoUpload />);
  choose(photo);
  fireEvent.click(screen.getByText("Analyze Photo"));
  expect(await screen.findByRole("alert")).toHaveTextContent("No meal found");
  fireEvent.click(screen.getByText("Analyze Photo"));
  await screen.findByText("Detected meal");
});
