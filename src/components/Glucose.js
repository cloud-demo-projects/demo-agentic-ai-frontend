import { useEffect, useRef, useState } from "react";
import { getReadings, saveReading } from "../api/glucoseApi";
import useMealHistory from "./useMealHistory";
import "./Glucose.css";

const contexts = {
  fasting: "Fasting", "pre-meal": "Before meal", "post-meal": "After meal", other: "Other"
};

function localTime(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function display(value, unit) {
  const number = unit === "mg/dL" ? value : value / 18;
  return number.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function ReadingForm({ user, meal, history, onSaved, onLog }) {
  const [linkedId, setLinkedId] = useState(meal?.mealId || "");
  const [unit, setUnit] = useState("mg/dL");
  const [value, setValue] = useState("");
  const [context, setContext] = useState(meal ? "post-meal" : "other");
  const [time, setTime] = useState(() => localTime(new Date()));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (saving || !value) return;
    setError("");
    setMessage("");
    const numeric = Number(value.trim().replace(",", "."));
    if (!/^[0-9]+([.,][0-9]{1,2})?$/.test(value.trim()) || numeric <= 0) {
      setError("Enter a positive value with up to two decimal places.");
      return;
    }
    const date = new Date(time);
    if (!Number.isFinite(date.getTime()) || localTime(date) !== time || date > new Date()) {
      setError("Enter a valid local measurement time in the past or now.");
      return;
    }
    setSaving(true);
    try {
      const row = await saveReading(user.id, {
        value: numeric, unit, context, recordedAt: date.toISOString(), mealId: linkedId || null
      });
      onSaved(row, unit);
      setMessage("Reading saved.");
      setValue("");
      if (!meal && linkedId) {
        setLinkedId("");
        setContext("other");
      }
      setTime(localTime(new Date()));
    } catch (err) {
      setError(err.status >= 400 && err.status < 500 ? err.message :
        "Save could not be confirmed. Refresh readings before trying again.");
    } finally {
      setSaving(false);
    }
  }

  return <form className="panel reading-form" onSubmit={submit} onChange={() => {setMessage(""); setError("");}}>
    <h2><i className="bi bi-droplet" /> Add a reading</h2>
    <p>For {user.display_name || user.email}</p>
    <fieldset disabled={saving}>
      <div className="reading-pair">
        <label>Glucose value
          <input required className="form-control" type="text" inputMode="decimal"
            value={value} onChange={event => setValue(event.target.value)} />
        </label>
        <label>Entry unit
          <select className="form-select" value={unit} onChange={event => {
            setUnit(event.target.value);
            setValue("");
          }}><option>mg/dL</option><option>mmol/L</option></select>
        </label>
      </div>
      {!meal && <div>
        <label>Link to meal (optional)
          <select className="form-select" value={linkedId} onChange={event => {
            const id = event.target.value;
            setLinkedId(id);
            if (id && !context.endsWith("-meal")) setContext("post-meal");
          }}>
            <option value="">No linked meal</option>
            {history.entries.map(entry => <option key={entry.mealId} value={entry.mealId}>
              {entry.type} · {entry.timestamp && new Date(entry.timestamp).toLocaleString(undefined,
                {dateStyle:"medium", timeStyle:"short"})} · {entry.meal}
            </option>)}
          </select>
        </label>
        {history.loading ? <small>Loading meals…</small> : history.error ?
          <small>Couldn’t load meals. <button type="button" className="plain" onClick={history.loadMore}>Retry</button></small> :
          history.hasMore ? <button type="button" className="plain" onClick={history.loadMore}>Load older meals</button> :
          !history.entries.length && <small>You can save a reading without a meal. <button type="button" className="plain" onClick={onLog}>Log a meal</button></small>}
      </div>}
      <label>Context
        <select className="form-select" value={context} onChange={event => setContext(event.target.value)}>
          {Object.entries(contexts).filter(([key]) => !linkedId || key.endsWith("-meal"))
            .map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <label>Measured at (local time)
        <input className="form-control" type="datetime-local" required value={time}
          onChange={event => setTime(event.target.value)} />
      </label>
      <button className="action" disabled={saving || !value}>{saving ? "Saving…" : "Save reading"}</button>
    </fieldset>
    {message && <p role="status">{message}</p>}
    {error && <p className="alert alert-warning" role="alert">{error}</p>}
  </form>;
}

export default function Glucose({ user, meal, onAll, onLog }) {
  const [rows, setRows] = useState([]);
  const [unit, setUnit] = useState("mg/dL");
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef(null);
  const userId = user?.id;
  const mealId = meal?.mealId;
  const history = useMealHistory(meal ? null : userId, []);
  const descriptions = new Map(history.entries.map(entry => [entry.mealId, entry.meal]));

  async function load(id, link, offset) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError(false);
    try {
      const result = await getReadings(id, { mealId: link, offset, signal: controller.signal });
      if (controller.signal.aborted) return;
      setRows(previous => offset ? [...previous, ...result.readings] : result.readings);
      setHasMore(result.hasMore);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  useEffect(() => {
    if (userId) load(userId, mealId, 0);
    return () => pending.current?.abort();
  }, [userId, mealId]);

  function saved(row, entryUnit) {
    setUnit(entryUnit);
    setRows(previous => [row, ...previous]);
    setHasMore(false);
    load(userId, mealId, 0);
  }

  return <div className="glucose">
    <div className="page-title"><h1>Glucose readings</h1>
      {meal && <button className="plain" onClick={onAll}>All readings →</button>}
    </div>
    {!user ? <p className="panel">Select a profile above to view or record readings.</p> : <>
      <p>Manual measurements are stored separately from AI estimates. Anyone with access to this demo can select a profile and see its readings. Use test data only.</p>
      {meal && <div className="meal-link"><strong>Linked meal · {meal.type}</strong> {meal.meal}</div>}
      <div className="reading-grid">
        <ReadingForm user={user} meal={meal} history={history} onSaved={saved} onLog={onLog} />
        <section className="panel">
          <h2><i className="bi bi-clock-history" /> {meal ? "Readings for this meal" : "Reading history"}</h2>
          <div className="reading-controls">
            <label>Display unit
              <select className="form-select" value={unit} onChange={event => setUnit(event.target.value)}>
                <option>mg/dL</option><option>mmol/L</option>
              </select>
            </label>
            <button className="plain" onClick={() => load(userId, mealId, 0)} disabled={busy}>Refresh readings</button>
          </div>
          {busy && <p aria-live="polite">Loading readings…</p>}
          {error && <p role="alert">History could not be loaded. Refresh readings to retry.</p>}
          {!busy && !error && !rows.length && <p>No readings saved here yet. {meal ? "Choose Before meal or After meal to link a measurement to this meal." : "If you track glucose, enter your measurement, unit and time."}</p>}
          <ul className="readings">
            {rows.map(row => <li key={row.id}>
              <div><strong>{contexts[row.context] || "Other"}</strong>
                <small>{new Date(row.recordedAt).toLocaleString(undefined, {dateStyle:"medium",timeStyle:"short"})}
                  {row.mealId && !meal && " · " + (descriptions.get(row.mealId) || "Linked to meal")}</small></div>
              <strong>{display(row.value, unit)} {unit}</strong>
            </li>)}
          </ul>
          {hasMore && <button className="plain" disabled={busy} onClick={() => load(userId, mealId, rows.length)}>Older readings</button>}
        </section>
      </div>
    </>}
  </div>;
}
