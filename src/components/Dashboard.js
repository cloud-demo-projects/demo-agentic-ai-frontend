import { useState } from "react";
import Modal from "react-bootstrap/Modal";
import { logMeal } from "../api/mealApi";
import useMealHistory from "./useMealHistory";
import MealReview from "./MealReview";
import bowl from "./bowl.svg";

const issues = {
  review_storage: "Analysis saved. Full coaching details may be unavailable after refresh.",
  ai_request: "The AI service could not complete the request.",
  ai_rate_limit: "The AI service reached its request limit.",
  ai_response: "The AI response was missing or could not be validated.",
  analysis_storage: "The estimates are available here, but the database did not confirm saving them.",
  meal_history: "Analysis saved. Meal history could not be loaded for coaching.",
  food_patterns: "Analysis saved. The food pattern update did not finish."
};

function mealMessage(entry) {
  if (entry.fromHistory) return entry.analysis ? "Saved meal and analysis" : "Saved meal · No analysis on file";
  if (entry.status === "completed") return "Meal saved and analyzed.";
  const detail = issues[entry.issue] || (entry.status === "analysis_unavailable"
    ? "AI analysis is unavailable." : "The follow-up processing did not finish.");
  return "Meal saved. " + detail + " No need to log it again.";
}

const tips = [
  ["Include portions", "Try “one cup of brown rice, two eggs and half an avocado”. Amounts help your coach estimate the meal."],
  ["Mention preparation", "Include details like grilled, fried or steamed when describing the foods on your plate."],
  ["Compare similar meals", "Use the same meal type each time. After two scored entries of that type, your coach can compare similar meals."]
];

const icons = { Breakfast: "sunrise", Lunch: "sun", Dinner: "moon-stars", Snack: "apple" };

function MealForm({ user, close, onSave }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hour = new Date().getHours();
  const [type, setType] = useState(hour < 11 ? "Breakfast" : hour < 16 ? "Lunch" : "Dinner");

  async function submit(event) {
    event.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await logMeal({ userId: user.id, mealType: type.toLowerCase(), mealText: text });
      onSave({ ...result, type, meal: text.trim() });
      close();
    } catch (err) {
      setError(err.status >= 400 && err.status < 500 ? err.message :
        "Could not confirm the save. Check the connection before retrying to avoid duplicate meals.");
      setBusy(false);
    }
  }

  return <Modal show centered onHide={busy ? () => {} : close} aria-labelledby="meal-title">
    <Modal.Header closeButton={!busy}><Modal.Title id="meal-title">Log a meal</Modal.Title></Modal.Header>
    <form onSubmit={submit}>
      <Modal.Body>
        <p>For {user.display_name || user.email}</p>
        <label htmlFor="type">Meal type</label>
        <select id="type" className="form-select mt-1 mb-3" value={type} onChange={e => setType(e.target.value)} disabled={busy}>
          {Object.keys(icons).map(name => <option key={name}>{name}</option>)}
        </select>
        <label htmlFor="meal">What did you eat?</label>
        <textarea id="meal" className="form-control mt-1" rows="4" required value={text} disabled={busy}
          placeholder="Two eggs, a slice of toast and an apple" onChange={e => setText(e.target.value)} />
        <small>Saving sends your meal for AI analysis.</small>
        {error && <p className="alert alert-danger mt-3" role="alert">{error}</p>}
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="plain" disabled={busy} onClick={close}>Cancel</button>
        <button className="action" disabled={busy || !text.trim()}>{busy ? "Analyzing…" : "Save & analyze"}</button>
      </Modal.Footer>
    </form>
  </Modal>;
}

function LoggingTips() {
  const [index, setIndex] = useState(0);
  return <section className="panel coach" aria-label="Coach notes">
    <h2><i className="bi bi-stars" /> Coach notes</h2>

      <div aria-live="polite"><h3>{tips[index][0]}</h3><p>{tips[index][1]}</p></div>
      <div className="tiprow"><small>Logging tip {index + 1} of {tips.length}</small>
        <button className="plain" onClick={() => setIndex((index + 1) % tips.length)}>Next tip <i className="bi bi-arrow-right" /></button>
      </div>
  </section>;
}

function EmptyJournal() {
  return <section className="panel journal">
    <h2><i className="bi bi-journal-text" /> Meal journal <span>0</span></h2>
    <small>Saved meals for the selected profile.</small>
    <div className="blank"><i className="bi bi-fork-knife" />
      <h3>No saved meals yet</h3><p>Your meal details and estimates will appear here.</p>
    </div>
  </section>;
}

function Trends({ latest }) {
  const trend = latest?.coaching?.trend;
  const patterns = latest?.patterns;
  return <section className="panel">
    <h2><i className="bi bi-graph-up" /> Estimated meal impact</h2>
    {patterns?.avgImpactScore != null ?
      <p className="mt-3">Recent average {patterns.avgImpactScore}/3 · {patterns.highImpactCount} high-impact estimates in up to 10 meals.</p> :
      <p className="mt-3">Log a meal to load recent estimates for this profile.</p>}
    {trend ? [["Earlier three",trend.earlierAverage],["Recent three",trend.recentAverage]].map(([label,value]) =>
      <div className="trend" key={label}>{label}<meter min="0" max="3" value={value} aria-label={label} />{value}/3</div>) :
      <p>Trend comparisons need six scored meals before the latest entry.</p>}
    <small>AI estimates use a 1–3 scale. No glucose measurements are used.</small>
  </section>;
}

export default function Dashboard({ user, entries: sessionEntries, onSave, page }) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const { entries, loading, error, hasMore, loadMore } = useMealHistory(user?.id, sessionEntries);
  const latest = entries[0];
  const name = user?.display_name?.trim().split(/\s+/)[0];
  function start() {
    if (user) return setOpen(true);
    setPrompt(true);
    const picker = document.getElementById("active-profile");
    if (picker.disabled) document.getElementById("new-profile")?.focus();
    else picker.focus();
  }
  return <>
    <div className="page-title">
      <h1>{page === "Trends" ? "Trends" : name ? "Welcome, " + name : "Your dashboard"}</h1>
      <span><i className="bi bi-calendar3" /> {new Date().toLocaleDateString("en-GB", {weekday:"long", day:"numeric", month:"long"})}</span>
    </div>
    {loading && <p aria-live="polite">Loading saved meals…</p>}
    {error && <div className="alert alert-warning" role="alert">
      Could not load saved meals. <button className="plain" onClick={loadMore}>Retry history</button>
    </div>}
    {page === "Trends" ? <Trends latest={latest} /> : latest ? (
      <MealReview key={latest.mealId} entries={entries} onLog={start} mealMessage={mealMessage} />
    ) : <>
      <section className="hero">
        <img src={bowl} alt="" />
        <div>
          <h2>What’s on your plate?</h2>
          <p>Describe a meal for a nutrition breakdown and a personal coaching tip.</p>
          <button className="action" onClick={start}><i className="bi bi-plus-lg" /> Log a meal</button>
          {prompt && !user && <div role="status">Select or create a profile above to start.</div>}
        </div>
      </section>
      {!loading && !error && <div className="panels"><EmptyJournal /><LoggingTips /></div>}
    </>}
    {page === "Overview" && hasMore && !loading && !error &&
      <button className="action mt-3" onClick={loadMore}>Load older meals</button>}
    {open && user && <MealForm user={user} onSave={onSave} close={() => setOpen(false)} />}
  </>;
}
