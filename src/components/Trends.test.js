import { fireEvent, render, screen } from "@testing-library/react";
import { getMealHistory } from "../api/mealApi";
import { dayStart, fetchTrendMeals, summarize } from "./trendData";
import Trends from "./Trends";

jest.mock("../api/mealApi");
const today = new Date(2026, 0, 3);
const meal = (offset, level, type = "Lunch", base = today) => ({
  mealId: String(offset) + level,
  mealType: type,
  timestamp: dayStart(base, offset).toISOString(),
  analysis: level ? { glycemicImpact: level } : null,
});

beforeEach(() => jest.resetAllMocks());

test("counts all meals, averages only known scores and keeps calendar gaps", () => {
  const values = [meal(-14,"high"),meal(-13,"low"),meal(-7,"high"),meal(-6,"medium"),
    meal(-2,null),meal(-1,"unknown"),meal(0,"high","lunch"),meal(0,"low","Dinner"),meal(1,"low")];
  const result = summarize(values, today, 7);
  expect(result).toMatchObject({total:5,scored:3,average:5.5,priorAverage:5.5,priorCount:2,
    levels:{low:1,medium:1,high:1}});
  expect(result.categories[0]).toMatchObject({name:"lunch",count:2,average:7.25});
  expect(result.days.map(day => day.average)).toEqual([5.5,null,null,null,null,null,5.5]);
  expect(result.days[6].total).toBe(2);
});

test("loads multiple pages, deduplicates IDs and stops beyond the earlier window", async () => {
  const row = meal(0,"high");
  getMealHistory.mockResolvedValueOnce({meals:[row],hasMore:true})
    .mockResolvedValueOnce({meals:[row,meal(-13,"low"),meal(-14,"high")],hasMore:true});
  const signal = new AbortController().signal;
  const rows = await fetchTrendMeals("u", dayStart(today,-13), signal);
  expect(rows).toHaveLength(2);
  expect(getMealHistory).toHaveBeenLastCalledWith("u", {limit:100,offset:1,signal});
  expect(getMealHistory).toHaveBeenCalledTimes(2);
});

test("lets users inspect an unscored day and extend the range", async () => {
  const now = new Date();
  getMealHistory.mockResolvedValue({meals:[meal(0,"high","Dinner",now),meal(-10,"low","Lunch",now)],hasMore:false});
  render(<Trends user={{id:"u"}} />);
  expect(await screen.findByText("+7.00")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Inspect day"), {target:{value:"0"}});
  expect(screen.getByText("No estimate")).toBeInTheDocument();
  fireEvent.click(screen.getByText("30 days"));
  expect(await screen.findByText("No previous estimates")).toBeInTheDocument();
  expect(screen.getByText("2 with estimates")).toBeInTheDocument();
  expect(screen.getByText("30 days")).toHaveAttribute("aria-pressed","true");
});

test("shows retry and an honest empty state", async () => {
  getMealHistory.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({meals:[],hasMore:false});
  const back = jest.fn();
  render(<Trends user={{id:"u"}} onLog={back} />);
  fireEvent.click(await screen.findByText("Retry"));
  fireEvent.click(await screen.findByText("Log a meal"));
  expect(back).toHaveBeenCalled();
});

test("switching profiles aborts the old request", async () => {
  getMealHistory.mockReturnValueOnce(new Promise(() => {})).mockResolvedValue({meals:[],hasMore:false});
  const view = render(<Trends user={{id:"one"}} />);
  const signal = getMealHistory.mock.calls[0][1].signal;
  view.rerender(<Trends user={{id:"two"}} />);
  expect(signal.aborted).toBe(true);
  await screen.findByText("No meals in this period");
});

test("individual scores remain distinct within a band and mix with older meals", () => {
  const rows = [4,7,10,0,11].map(impactScore => ({...meal(0), analysis:{impactScore}}));
  const result = summarize([...rows,meal(0,"low")], today, 7);
  expect(result).toMatchObject({total:6,scored:4,average:5.75,levels:{low:1,medium:2,high:1}});
});
