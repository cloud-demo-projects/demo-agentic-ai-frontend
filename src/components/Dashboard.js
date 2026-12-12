import { useState } from "react";
import { MealForm } from "./MealForm";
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

export default function Dashboard({ user, entries: sessionEntries, onSave, onReadings }) {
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
      <h1>{name ? "Welcome, " + name : "Your dashboard"}</h1>
      <span><i className="bi bi-calendar3" /> {new Date().toLocaleDateString("en-GB", {weekday:"long", day:"numeric", month:"long"})}</span>
    </div>
    {loading && <p aria-live="polite">Loading saved meals…</p>}
    {error && <div className="alert alert-warning" role="alert">
      Could not load saved meals. <button className="plain" onClick={loadMore}>Retry history</button>
    </div>}
    {latest ? (
      <MealReview key={latest.mealId} entries={entries} onLog={start} mealMessage={mealMessage} onReadings={onReadings} />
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
    {hasMore && !loading && !error &&
      <button className="action mt-3" onClick={loadMore}>Load older meals</button>}
    {open && user && <MealForm user={user} onSave={onSave} close={() => setOpen(false)} />}
  </>;
}
