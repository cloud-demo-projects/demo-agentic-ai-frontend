import { useState } from "react";
import Modal from "react-bootstrap/Modal";
import { logMeal } from "../api/mealApi";
import PhotoUpload from "./PhotoUpload";

const icons = { Breakfast: "sunrise", Lunch: "sun", Dinner: "moon-stars", Snack: "apple" };

export function MealForm({ user, close, onSave, initialText = "" }) {
  const [text, setText] = useState(initialText);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hour = new Date().getHours();
  const [type, setType] = useState(hour < 11 ? "Breakfast" : hour < 16 ? "Lunch" : "Dinner");

  async function submit(event) {
    event.preventDefault();
    if (!text.trim() || busy || photoBusy) return;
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
        <button className="plain mb-2" type="button" disabled={busy || photoBusy} aria-expanded={photoOpen}
          onClick={() => setPhotoOpen(!photoOpen)}><i className="bi bi-camera" /> {photoOpen ? "Close photo" : "Upload Meal Photo"}</button>
        {photoOpen && <PhotoUpload inline disabled={busy} onBusy={setPhotoBusy}
          onUse={description => {setText(description); setPhotoOpen(false);}} />}
        <label htmlFor="meal">What did you eat?</label>
        <textarea id="meal" className="form-control mt-1" rows="4" required value={text} disabled={busy}
          placeholder="Two eggs, a slice of toast and an apple" onChange={e => setText(e.target.value)} />
        <small>Saving sends your meal for AI analysis.</small>
        {error && <p className="alert alert-danger mt-3" role="alert">{error}</p>}
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="plain" disabled={busy} onClick={close}>Cancel</button>
        <button className="action" disabled={busy || photoBusy || !text.trim()}>{busy ? "Analyzing…" : "Save & analyze"}</button>
      </Modal.Footer>
    </form>
  </Modal>;
}
