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

export default function UserPicker({ selected, onSelect }) {
  const [users, setUsers] = useState([]);
  const [busy, setBusy] = useState("loading");
  const [showForm, setShowForm] = useState(false);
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
  }, [select]);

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

  return (
    <section className="card border-0 p-3 p-md-4 mb-4" aria-label="Profile management">
      <div className="d-flex flex-wrap gap-3 align-items-end">
        <div className="flex-grow-1" style={{ minWidth: 0, flexBasis: "16rem" }}>
          <label className="form-label fw-semibold" htmlFor="active-profile">Active profile</label>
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
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-secondary" disabled={!!busy} onClick={refresh}>Refresh</button>
          <button className="btn btn-primary" disabled={!!busy} aria-expanded={showForm}
            onClick={() => { setShowForm(!showForm); setError(""); setNotice(""); }}>
            {showForm ? "Cancel" : "New profile"}
          </button>
        </div>
      </div>
      {showForm && (
        <form className="row g-3 mt-2 border-top align-items-end" onSubmit={submit}>
          <div className="col-md">
            <label htmlFor="profile-name" className="form-label">Display name (optional)</label>
            <input id="profile-name" name="displayName" className="form-control" autoComplete="name" disabled={!!busy} />
          </div>
          <div className="col-md">
            <label htmlFor="profile-email" className="form-label">Email</label>
            <input id="profile-email" name="email" type="email" required autoComplete="email" className="form-control" disabled={!!busy} />
          </div>
          <div className="col-md-auto">
            <button type="submit" className="btn btn-success" disabled={!!busy}>
              {busy === "saving" ? "Creating…" : "Create profile"}
            </button>
          </div>
        </form>
      )}
      {error && <div role="alert" className="alert alert-danger mt-3 mb-0">{error}</div>}
      {notice && <div role="status" className="text-success mt-2">{notice}</div>}
    </section>
  );
}
