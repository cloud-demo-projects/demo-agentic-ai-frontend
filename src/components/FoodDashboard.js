import { useEffect, useState } from "react";
import { getFoodPatterns } from "../api/foodApi";
import "./FoodDashboard.css";

const byFrequency = (a, b) => b.mealCount - a.mealCount || a.name.localeCompare(b.name);
const orders = {
  frequency: byFrequency,
  higher: (a, b) => b.averageImpact - a.averageImpact || byFrequency(a, b),
  lower: (a, b) => a.averageImpact - b.averageImpact || byFrequency(a, b),
  name: (a, b) => a.name.localeCompare(b.name),
};

function FoodList({ foods }) {
  const [query, setQuery] = useState("");
  const [repeated, setRepeated] = useState(false);
  const [sort, setSort] = useState("frequency");
  const matches = foods.filter(food =>
    (!repeated || food.mealCount > 1) && food.name.toLowerCase().includes(query.trim().toLowerCase())
  ).sort(orders[sort]);
  const repeatCount = foods.filter(food => food.mealCount > 1).length;

  return <>
    <dl className="food-summary">
      <div><dt>Foods tracked</dt><dd>{foods.length}</dd></div>
      <div><dt>Seen in multiple meals</dt><dd>{repeatCount}</dd></div>
      <div><dt>Seen once</dt><dd>{foods.length - repeatCount}</dd></div>
    </dl>
    <section className="panel" aria-label="Food patterns">
      <div className="food-controls">
        <label>Find a food
          <input type="search" className="form-control" value={query} placeholder="Search foods"
            onChange={event => setQuery(event.target.value)} />
        </label>
        <label>Sort by
          <select className="form-select" value={sort} onChange={event => setSort(event.target.value)}>
            <option value="frequency">Most frequent</option>
            <option value="higher">Highest estimated impact</option>
            <option value="lower">Lowest estimated impact</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </label>
        <label className="food-toggle"><input type="checkbox" checked={repeated}
          onChange={event => setRepeated(event.target.checked)} /> Repeated foods only</label>
      </div>
      <p className="food-count" aria-live="polite">Showing {matches.length} of {foods.length} foods</p>
      {matches.length ? <ul className="food-scores">
        {matches.map(({ name, mealCount, averageImpact, lastUpdated }) => (
          <li key={name}>
            <div>
              <strong>{name}</strong>
              <small>{mealCount} {mealCount === 1 ? "scored meal" : "scored meals"}
                {lastUpdated && " · Updated " + new Date(lastUpdated).toLocaleDateString(undefined, {dateStyle:"medium"})}
              </small>
            </div>
            <div className="food-gauge">
              <div aria-hidden="true"><span style={{left: ((averageImpact - 1) * 50) + "%"}} /></div>
              <strong>{averageImpact} / 3</strong>
            </div>
          </li>
        ))}
      </ul> : <div className="blank">
        <h3>No matching foods</h3>
        <button className="plain" onClick={() => {setQuery(""); setRepeated(false);}}>Clear filters</button>
      </div>}
    </section>
  </>;
}

export default function FoodDashboard({ user, onOverview }) {
  const [foods, setFoods] = useState(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const id = user?.id;
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    const { signal } = controller;
    setError(false);
    setFoods(null);
    getFoodPatterns(id, { signal })
      .then(rows => { if (!signal.aborted) setFoods(rows); })
      .catch(() => { if (!signal.aborted) setError(true); });
    return () => controller.abort();
  }, [id, revision]);

  return <div className="food-dashboard">
    <div className="page-title">
      <h1>Food intelligence</h1>
      {id && <button className="plain" onClick={() => setRevision(value => value + 1)}
        disabled={!foods && !error}><i className="bi bi-arrow-clockwise" /> Refresh foods</button>}
    </div>
    <p>Average estimated impact by food across scored meals. AI estimates use a scale of 1 (low), 2 (medium) and 3 (high). No glucose readings are used.</p>
    {!id ? <p className="panel">Select a profile above to see its food patterns.</p> :
      error ? <p role="alert" className="alert alert-warning">Could not load food patterns. Try Refresh foods.</p> :
      !foods ? <p role="status">Loading foods…</p> :
      foods.length ? <FoodList foods={foods} /> :
      <section className="panel blank">
        <i className="bi bi-leaf" />
        <h3>No scored foods yet</h3>
        <p>Log a meal with named ingredients. Foods appear here once they have an individual estimate.</p>
        <button className="action mx-auto" onClick={onOverview}>Go to overview</button>
      </section>}
  </div>;
}
