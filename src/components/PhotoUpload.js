import { useEffect, useRef, useState } from "react";
import { analyzePhoto } from "../api/mealApi";
import { Nutrition } from "./MealReview";
import "./PhotoUpload.css";

export default function PhotoUpload({ onUse, inline = false, disabled = false, onBusy }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const pending = useRef(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => () => pending.current?.abort(), []);

  function choose(candidate) {
    setError("");
    setResult(null);
    setPreview("");
    setFile(null);
    if (!candidate) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(candidate.type)) {
      setError("Choose a JPEG, PNG or WebP photo.");
    } else if (!candidate.size || candidate.size > 8 * 1024 * 1024) {
      setError("Choose a non-empty photo up to 8 MB.");
    } else {
      setFile(candidate);
      return;
    }
    input.current.value = "";
  }

  async function analyze() {
    if (!file || busy || disabled) return;
    const controller = new AbortController();
    pending.current = controller;
    setError("");
    setBusy(true);
    onBusy?.(true);
    try {
      const data = await analyzePhoto(file, { signal: controller.signal });
      if (!controller.signal.aborted) setResult(data);
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message || "Could not analyze the photo.");
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false);
        onBusy?.(false);
      }
    }
  }

  return <section className={inline ? "photo inline-photo" : "panel photo"}>
    {!inline && <h2><i className="bi bi-camera" /> Upload Meal Photo</h2>}
    <label htmlFor="meal-photo">Choose a photo</label>
    <input id="meal-photo" ref={input} type="file" className="form-control"
      accept="image/jpeg,image/png,image/webp" disabled={busy || disabled}
      onChange={event => choose(event.target.files?.[0])} />
    <small>JPEG, PNG or WebP · Up to 8 MB and 25 megapixels.</small>
    {preview && <img className="meal-preview" src={preview} alt="Selected meal" />}
    <p>Analysis sends your photo to Azure OpenAI. The app does not save the image.</p>
    <div className="photo-actions">
      {!result && <button type="button" className="action" disabled={busy || disabled || !file} onClick={analyze}>
        {busy ? "Analyzing photo…" : "Analyze Photo"}
      </button>}
      {file && !busy && <button type="button" className="plain" disabled={disabled}
        onClick={() => { input.current.value = ""; choose(null); }}>Remove photo</button>}
    </div>
    {error && <p role="alert" className="alert alert-warning">{error}</p>}
    {result && <div className="photo-result">
      <h3>Detected meal</h3>
      <p>{result.mealText}</p>
      <small>Check the foods and portions before saving. Estimates may change after review.</small>
      {onUse ? <button type="button" className="action" disabled={disabled} onClick={() => onUse(result.mealText)}>
        {inline ? "Use this description" : "Review & log meal"}
      </button> : <p>Select a profile before uploading if you want to save the meal.</p>}
      <Nutrition analysis={result.analysis} />
    </div>}
  </section>;
}
