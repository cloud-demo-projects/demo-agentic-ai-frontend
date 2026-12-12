import { useEffect, useState } from "react";
import { getFoodPatterns } from "../api/foodApi";
import { getMealHistory } from "../api/mealApi";
import { getReadings } from "../api/glucoseApi";
import GoalInput from "./GoalInput";
import { Impact } from "./impactScale";
import "./MealPlanner.css";

const types = ["Breakfast", "Lunch", "Dinner", "Snack"];
const lower = text => text.trim().toLowerCase();

function Journal({ id, onLog }) {
  const [data, setData] = useState(null);
  const [revision, setRevision] = useState(0);
  const [type, setType] = useState("Breakfast");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("familiar");
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, offset: 0, limit: 100 };
    setData(null);
    Promise.allSettled([
      getMealHistory(id, options), getFoodPatterns(id, options), getReadings(id, options)
    ]).then(results => {
      if (controller.signal.aborted) return;
      const [journal, patterns, glucose] = results.map(result => result.value);
      const foods = patterns || [];
      const counts = new Map(foods.map(food => [lower(food.name), food.mealCount]));
      const meals = (journal?.meals || []).map(entry => {
        const names = (entry.analysis?.foods || []).map(food => lower(food.name));
        const readings = (glucose?.readings || []).filter(row => row.mealId === entry.mealId);
        const after = readings.find(row => row.context === "post-meal");
        return { ...entry, readings, after, search: [lower(entry.meal), ...names].join(" "),
          frequency: Math.max(0, ...names.map(name => counts.get(name) || 0)) };
      });
      setData({ meals, foods, missing: ["meal journal", "food patterns", "glucose readings"]
        .filter((_, index) => results[index].status === "rejected") });
    });
    return () => controller.abort();
  }, [id, revision]);

  const matches = (data?.meals || []).filter(entry => entry.search.includes(lower(query)));
  if (order === "familiar") matches.sort((a,b) => b.frequency - a.frequency);
  if (order === "linked") matches.sort((a,b) => Number(!!b.readings.length) - Number(!!a.readings.length));
  if (order === "after") matches.sort((a,b) =>
    (a.after?.value ?? Infinity) - (b.after?.value ?? Infinity));
  const ideas = matches.filter(entry => entry.type === type || entry.type === "Meal");

  return <section className="panel">
    <h2><i className="bi bi-journal" /> Ideas from your journal</h2>
    <small>Up to 100 recent meals and 100 recent readings. Linked readings show past observations only.</small>
    {!data && <p role="status">Loading your history…</p>}
    {!!data?.missing.length && <p role="alert">Couldn’t load {data.missing.join(", ")}.
      <button className="plain" onClick={() => setRevision(revision+1)}>Retry history</button></p>}
    {data && !data.missing.includes("meal journal") && !data.meals.length && <>
      <h3 className="h5 mt-3">Start your meal journal</h3>
      <p>Ask for a meal using just your preferences. Log meals as you eat them so future suggestions can draw on your favorite foods.</p>
      <button className="action" onClick={onLog}>Log a meal</button>
    </>}
    {data?.meals.length > 0 && <>
      <label>Find a food or meal
        <input type="search" className="form-control" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {data?.foods.slice(0,6).map(food => <button key={food.name} className="plain"
        aria-pressed={query === food.name} onClick={() => setQuery(query === food.name ? "" : food.name)}>
        {food.name} · {food.mealCount}</button>)}
      <label>Sort ideas by
        <select className="form-select" value={order} onChange={event => setOrder(event.target.value)}>
          <option value="familiar">Most frequent ingredient first</option>
          <option value="recent">Newest meals first</option>
          <option value="linked">Meals with linked readings first</option>
          <option value="after">Latest after-meal value, low to high</option>
        </select>
      </label>
      <div>{types.map(slot => <button className="plain" key={slot}
        aria-pressed={type === slot} onClick={() => setType(slot)}>{slot}</button>)}</div>
      {!ideas.length && <p>No matching ideas for {type.toLowerCase()}. Try another meal type.
        {query && <button className="plain" onClick={() => setQuery("")}>Clear search</button>}</p>}
      <div className="ideas">{ideas.map(entry => <article key={entry.mealId}>
        <small>{new Date(entry.timestamp).toLocaleDateString()}</small>
        <strong>{entry.meal}</strong>
        <div className="journal-impact">
          <small>AI-estimated glycemic impact</small>
          <Impact level={entry.analysis?.glycemicImpact} score={entry.analysis?.impactScore} />
        </div>
        {entry.readings.map(row => <small key={row.id}>
          {row.context === "pre-meal" ? "Before" : "After"} · {row.value} mg/dL · {new Date(row.recordedAt).toLocaleString()}
        </small>)}
      </article>)}</div>
    </>}
  </section>;
}

export default function MealPlanner({ user, onLog }) {
  return <>
    <div className="page-title"><h1>Meal Ideas</h1></div>
    {user ? <div key={user.id}>
      <p>Planning for {user.display_name || user.email}. Use test data only.</p>
      <div className="panels planner">
        <GoalInput user={user} />
        <Journal id={user.id} onLog={onLog} />
      </div>
    </div> :
      <p className="panel">Select a profile above to request a meal or browse your journal.</p>}
  </>;
}
