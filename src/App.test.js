import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { getUsers, registerUser } from "./api/userApi";

jest.mock("./api/userApi");

const one = { id: "1", display_name: "Alex", email: "alex@example.com" };
const two = { id: "2", display_name: null, email: "sam@example.com" };
const picker = () => screen.getByRole("combobox", { name: "Active profile" });

beforeEach(() => {
  jest.resetAllMocks();
  sessionStorage.clear();
  getUsers.mockResolvedValue([one, two]);
});

function submit() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: two.email } });
  fireEvent.click(screen.getByText("Create profile"));
}

test("renders the health app and restores a validated selection after reload", async () => {
  const view = render(<App />);
  expect(screen.getByRole("heading", { name: /AI Health Strategist App/i })).toBeInTheDocument();
  await screen.findByText(two.email);
  expect(picker()).toHaveValue("");
  fireEvent.change(picker(), { target: { value: one.id } });
  fireEvent.change(picker(), { target: { value: two.id } });
  view.unmount();
  render(<App />);
  await waitFor(() => expect(picker()).toHaveValue(two.id));
  getUsers.mockResolvedValue([one]);
  fireEvent.click(screen.getByText("Refresh"));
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
  fireEvent.click(screen.getByText("Refresh"));
  await waitFor(() => expect(picker()).toHaveValue(two.id));
  expect(registerUser).toHaveBeenCalledTimes(1);
});

test("allows recovery from an initial connection error", async () => {
  getUsers.mockRejectedValueOnce(new Error("offline"));
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load profiles");
  fireEvent.click(screen.getByText("Refresh"));
  await screen.findByText(two.email);
  expect(picker()).toBeEnabled();
});
