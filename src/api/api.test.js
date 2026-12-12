import { getReadings, saveReading } from "./glucoseApi";
import { getFoodPatterns } from "./foodApi";
import apiClient from "./apiClient";
import { getUsers, registerUser } from "./userApi";
import { analyzePhoto, getMealHistory, logMeal } from "./mealApi";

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

test("loads a dated page for the requested profile", async () => {
  respond({ meals: [{ mealId: "m", userId: "u", mealType: "lunch" }], hasMore: false });
  const result = await getMealHistory("u", {offset: 20});
  expect(result.meals[0]).toMatchObject({ type: "Lunch", fromHistory: true });
  expect(apiClient.getUri(request())).toBe(apiClient.defaults.baseURL + "/users/u/meals?limit=20&offset=20");
});

test("rejects meals belonging to another profile", async () => {
  respond({ meals: [{ mealId: "m", userId: "other" }], hasMore: false });
  await expect(getMealHistory("u")).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
});

test("loads scoped food patterns and rejects a different profile", async () => {
  respond({userId:"u",foods:[]});
  await expect(getFoodPatterns("u")).resolves.toEqual([]);
  expect(request().url).toBe("/users/u/food-patterns");
  respond({userId:"different",foods:[]});
  await expect(getFoodPatterns("u")).rejects.toMatchObject({code:"INVALID_RESPONSE"});
});

test("uses scoped glucose endpoints and checks profile identity", async () => {
  respond({userId:"other",readings:[]});
  await expect(getReadings("u",{mealId:"meal", offset:0})).rejects.toMatchObject({code:"INVALID_RESPONSE"});
  expect(request().url).toBe("/users/u/glucose-readings");
  expect(request().params.mealId).toBe("meal");
  respond({id:"reading"});
  await saveReading("u",{value:110,unit:"mg/dL"});
  expect(adapter.mock.calls[1][0].method).toBe("post");
});

test("sends the original file as multipart form data", async () => {
  respond({mealText:"Rice",analysis:{macros:{}}});
  const file = new File(["photo"],"meal.jpg",{type:"image/jpeg"});
  await analyzePhoto(file);
  expect(request().url).toBe("/analyze_photo");
  expect(request().data.get("file")).toBe(file);
});
