import { useEffect, useRef, useState } from "react";
import { suggestMeal } from "../api/mealApi";

export default function GoalInput({ user }) {
  const [request, setRequest] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function submit(event) {
    event.preventDefault();
    if (!request.trim() || busy) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const data = await suggestMeal(user.id, request, controller.signal);
      if (!controller.signal.aborted) setResult(data);
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message || "Try again.");
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const idea = result?.suggestion;
  return <section className="panel">
    <h2><i className="bi bi-stars" /> Ask for a meal</h2>
    <form onSubmit={submit}>
      <label>What would you like to eat?
        <textarea rows={3} className="form-control" maxLength={500} required disabled={busy}
          placeholder="Suggest a low-carb lunch rich in protein"
          value={request} onChange={event => {
            setRequest(event.target.value);
            setResult(null);
            setError("");
          }} />
      </label>
      <small>Your request, recent meals and frequent foods will be shared with Azure OpenAI for this suggestion.</small>
      <button className="action mt-3" disabled={busy || !request.trim()}>
        {busy ? "Finding a meal…" : "Suggest a meal"}
      </button>
    </form>
    {error && <p className="alert alert-warning mt-3" role="alert">{error}</p>}
    {idea && <article className="suggestion" aria-live="polite">
      <small>AI suggestion · {idea.mealType}</small>
      <h3>{idea.meal}</h3>
      <p>{idea.preparation}</p>
      <strong>Why this meal?</strong>
      <p>{idea.reason}</p>
      <small>{result.mealCount || result.foodCount ?
        "History reviewed · " + result.mealCount + " recent meals · " + result.foodCount + " food patterns" :
        "No history yet. This idea uses only your request."}</small>
      <small>Check ingredients and portions against your dietary needs.</small>
    </article>}
  </section>;
}
