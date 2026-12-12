import { useState } from "react";
import { Impact } from "./impactScale";
import "./MealReview.css";

const nutrients = [
  ["calories", "Calories", "kcal"], ["protein", "Protein", "g"],
  ["carbs", "Carbs", "g"], ["fat", "Fat", "g"], ["fibre", "Fibre", "g"]
];

function formatAmount(value, unit) {
  const amount = String(value ?? "").trim();
  if (!amount || amount.toLowerCase() === "unknown") return "—";
  return /^\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?$/.test(amount)
    ? amount + " " + unit : amount;
}

export function Nutrition({ analysis }) {
  if (!analysis) return <section className="panel">
    <h2><i className="bi bi-pie-chart" /> Nutrition</h2>
    <p>No estimates are available for this entry.</p>
  </section>;

  const { foods = [], predictedSpike } = analysis;
  return <section className="panel nutrition" aria-label="Nutrition estimates">
    <h2><i className="bi bi-pie-chart" /> Nutrition</h2>
    <small>AI estimates for this meal</small>
    <dl className="macro-grid">
      {nutrients.map(([key, label, unit]) => <div key={key}>
        <dt>{label}</dt>
        <dd>{formatAmount(analysis.macros?.[key], unit)}</dd>
      </div>)}
    </dl>
    <div className="impact-row"><strong>Estimated glycemic impact</strong>
      <Impact level={analysis.glycemicImpact} score={analysis.impactScore} />
    </div>
    {predictedSpike && predictedSpike !== "unknown" &&
      <p>Predicted glucose change: {predictedSpike}</p>}
    <small>No glucose readings were used.</small>
    {foods.length > 0 && <>
      <h3>Estimated impact by food</h3>
      <ul className="food-list">
        {foods.map(food => <li key={food.name} className="impact-row">
          {food.name}<Impact level={food.glycemicImpact} score={food.impactScore} />
        </li>)}
      </ul>
    </>}
  </section>;
}

function Guidance({ entry }) {
  const { coaching, analysis, insights = [] } = entry;
  const suggestions = (analysis?.suggestions || []).filter(tip => tip.trim() && tip !== coaching?.nextStep);
  const baseline = coaching?.baseline;
  const scale = coaching?.scaleMax ?? 3;
  const comparison = { higher: "Above", lower: "Below", similar: "Near" }[baseline?.comparison];
  return <section className="panel coach" aria-label="Coach notes">
    <h2><i className="bi bi-stars" /> Coach notes</h2>
    {coaching ? <>
      {scale === 3 && <small>Saved coaching uses the original 1–3 scale.</small>}
      {comparison && baseline.count > 0 && <div className="comparison">
        {comparison} your {baseline.mealType || "meal"} average
        <strong>{coaching.currentScore}/{scale} vs {baseline.average}/{scale}</strong>
      </div>}
      <h3>{coaching.nextStep}</h3>
      <p>{coaching.reason}</p>
      <small>{coaching.disclaimer}</small>
    </> : <p className="mt-3">Personalized coaching is unavailable for this meal.</p>}
    {suggestions.length > 0 && <>
      <h3>More ideas</h3>
      <ul>{suggestions.map((tip, index) => <li key={index}>{tip}</li>)}</ul>
    </>}
    {insights.length > 0 && <details>
      <summary>Meal insights ({insights.length})</summary>
      <ul>{insights.map((item, index) => <li key={index}>{item}</li>)}</ul>
    </details>}
  </section>;
}

export default function MealReview({ entries, onLog, mealMessage, onReadings }) {
  const [selectedId, setSelectedId] = useState(entries[0].mealId);
  const current = entries.find(entry => entry.mealId === selectedId) || entries[0];
  const complete = current.status === "completed";
  return <div className="meal-review">
    <section className="journal-bar" aria-label="Meal journal">
      <div>
        <label htmlFor="journal-choice"><i className="bi bi-journal-text" /> Meal journal · Saved meals</label>
        <select id="journal-choice" className="form-select" value={current.mealId}
          onChange={event => setSelectedId(event.target.value)}>
          {entries.map(entry => <option key={entry.mealId} value={entry.mealId}>
            {entry.timestamp && new Date(entry.timestamp).toLocaleString(undefined, {dateStyle:"medium", timeStyle:"short"})} · {entry.type} · {entry.meal}
          </option>)}
        </select>
      </div>
      <button className="action" onClick={onLog}><i className="bi bi-plus-lg" /> Log a meal</button>
    </section>
    <div key={current.mealId} aria-live="polite">
      <p role="status" className="saved"><i className={complete ? "bi bi-check-circle" : "bi bi-info-circle"} /> {mealMessage(current)}</p>
      <h2 className="meal-description">{current.meal}</h2>
      {onReadings && <button className="plain" onClick={() => onReadings(current)}><i className="bi bi-droplet" /> Glucose readings for this meal →</button>}
      <div className="panels">
        <Nutrition analysis={current.analysis} />
        <Guidance entry={current} />
      </div>
    </div>
    {current.fromHistory && current.analysis && !current.coaching && <p className="mt-3"><small>Only the original saved estimates are available for this meal.</small></p>}
  </div>;
}
