import { useCallback, useEffect, useRef, useState } from "react";
import { getUsers, registerUser } from "../api/userApi";

const storageKey = "mealCoach.profileId";

function remember(id) {
  try {
    if (id) sessionStorage.setItem(storageKey, id);
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Selection still works when browser storage is disabled.
  }
}

function savedId() {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export default function UserPicker({ selected, onSelect, showForm, setShowForm }) {
  const [users, setUsers] = useState([]);
  const [busy, setBusy] = useState("loading");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pendingEmail = useRef(null);
  const currentId = useRef(savedId());
  const request = useRef(null);

  const select = useCallback((user) => {
    currentId.current = user?.id || null;
    remember(currentId.current);
    onSelect(user || null);
  }, [onSelect]);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy("loading");
    setError("");
    setNotice("");
    try {
      const list = await getUsers({ all: true, signal: controller.signal });
      if (controller.signal.aborted) return;
      setUsers(list);
      const email = pendingEmail.current;
      const match = list.find(user => email ? user.email === email : user.id === currentId.current);
      select(match);
      if (email && match) {
        pendingEmail.current = null;
        setNotice("Profile created and selected.");
      } else if (email) {
        setError("Profile saved. Refresh the list to select it.");
      } else if (!list.length) {
        setShowForm(true);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(pendingEmail.current
          ? "Profile saved. Refresh the list to select it."
          : "Could not load profiles. Check the API connection and refresh.");
      }
    } finally {
      if (!controller.signal.aborted) setBusy("");
    }
  }, [select, setShowForm]);

  useEffect(() => {
    refresh();
    return () => request.current?.abort();
  }, [refresh]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const email = data.get("email").trim();
    setBusy("saving");
    setError("");
    setNotice("");
    try {
      const created = await registerUser({ email, displayName: data.get("displayName").trim() });
      pendingEmail.current = created.email || email;
      select(null);
      setShowForm(false);
      await refresh();
    } catch (err) {
      setError(err.status === 409
        ? "That email is already registered. Select the existing profile above."
        : err.message);
      setBusy("");
    }
  }

  const feedback = error || notice;
  return (
    <section className="profile" aria-label="Profile management">
      <div className="profile-controls">
        <span className="avatar" aria-hidden="true">{selected ? (selected.display_name || selected.email || "?")[0].toUpperCase() : <i className="bi bi-person" />}</span>
        <label className="visually-hidden" htmlFor="active-profile">Active profile</label>
        <select className="form-select" id="active-profile" value={selected?.id || ""}
          disabled={!!busy || !users.length}
          onChange={event => {
            pendingEmail.current = null;
            select(users.find(user => user.id === event.target.value));
            setNotice("");
            setError("");
            setShowForm(false);
          }}>
          <option value="">{busy === "loading" ? "Loading profiles…" : "Select a profile"}</option>
          {users.map(user => (
            <option key={user.id} value={user.id}>
              {user.display_name ? user.display_name + " · " : ""}{user.email}
            </option>
          ))}
        </select>
        <button className="plain" aria-label="Refresh" title="Refresh profiles" disabled={!!busy} onClick={refresh}><i className="bi bi-arrow-clockwise" /></button>
        <button id="new-profile" className="action" disabled={!!busy} aria-expanded={showForm}
          onClick={() => { setShowForm(!showForm); setError(""); setNotice(""); }}>
          {showForm ? "Cancel" : "New profile"}
        </button>
      </div>
      {showForm && (
        <form onSubmit={submit}>
          <p>Use test data only. Anyone using this demo can view profiles, meals and readings.</p>
          <label htmlFor="profile-name">Display name (optional)</label>
          <input autoFocus id="profile-name" name="displayName" className="form-control" autoComplete="name" disabled={!!busy} />
          <label htmlFor="profile-email">Email</label>
          <input id="profile-email" name="email" type="email" required autoComplete="email" className="form-control" disabled={!!busy} />
          <button type="submit" className="action" disabled={!!busy}>
            {busy === "saving" ? "Creating…" : "Create profile"}
          </button>
          {error && <div role="alert" className="alert alert-danger mt-3 mb-0">{error}</div>}
        </form>
      )}
      {!showForm && feedback && <div className="feedback" role={error ? "alert" : "status"}>
        <button aria-label="Dismiss" className="btn-close" onClick={() => { setNotice(""); setError(""); }} />
        {feedback}
      </div>}
    </section>
  );
}
