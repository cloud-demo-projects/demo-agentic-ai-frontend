import apiClient from "./apiClient";
import { getUsers, registerUser } from "./userApi";
import { logMeal } from "./mealApi";

const adapter = jest.fn();
const original = apiClient.defaults.adapter;
beforeEach(() => {
  adapter.mockReset();
  apiClient.defaults.adapter = adapter;
});
afterEach(() => { apiClient.defaults.adapter = original; });

const respond = data => adapter.mockResolvedValueOnce({ data, status: 200 });
const request = () => adapter.mock.calls[0][0];

test.each([
  [{}, "/users"],
  [{ all: true }, "/users?all=true"],
  [{ limit: 5, offset: 10 }, "/users?limit=5&offset=10"],
])("requests a user list with %j", async (params, path) => {
  respond([]);
  await expect(getUsers(params)).resolves.toEqual([]);
  expect(apiClient.getUri(request())).toBe(apiClient.defaults.baseURL + path);
  expect(request().method).toBe("get");
});

test.each([{ all: true, offset: 0 }, { limit: 101 }, { offset: -1 }])("rejects invalid pagination %j", async params => {
  await expect(getUsers(params)).rejects.toMatchObject({ code: "INVALID_PARAMS" });
  expect(adapter).not.toHaveBeenCalled();
});

test("registration trims values and excludes extra fields", async () => {
  respond({ email: "test@example.com" });
  await registerUser({ email: " test@example.com ", displayName: " Test ", extra: "unused" });
  expect(request()).toMatchObject({ method: "post", url: "/users" });
  expect(JSON.parse(request().data)).toEqual({ email: "test@example.com", displayName: "Test" });
});

test.each(["completed", "analysis_unavailable", "processing_incomplete"])("keeps saved meal status %s", async status => {
  const input = { userId: "user-id", mealText: "Rice", mealType: "lunch" };
  const result = { status, mealId: "meal-id", coaching: status === "completed" ? { nextStep: "Compare" } : null };
  respond(result);
  await expect(logMeal(input)).resolves.toEqual(result);
  expect(request()).toMatchObject({ method: "post", url: "/meals" });
  expect(JSON.parse(request().data)).toEqual(input);
  expect(adapter).toHaveBeenCalledTimes(1);
});

test("preserves duplicate email errors", async () => {
  adapter.mockRejectedValueOnce({ response: { status: 409, data: { error: "Email already registered" } } });
  await expect(registerUser({ email: "test@example.com" })).rejects.toMatchObject({
    name: "ApiError", status: 409, message: "Email already registered",
  });
});

test("reports a timeout without retrying", async () => {
  adapter.mockRejectedValueOnce({ code: "ECONNABORTED" });
  await expect(getUsers()).rejects.toThrow("timed out");
  expect(adapter).toHaveBeenCalledTimes(1);
});

test("rejects HTML from a misconfigured proxy", async () => {
  respond("<html></html>");
  await expect(getUsers()).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
});
