import { useCallback, useEffect, useRef, useState } from "react";
import { getMealHistory } from "../api/mealApi";

// Dashboard is keyed by profile in App. Only the current request may update its history.
export default function useMealHistory(userId, sessionEntries) {
  const [stored, setStored] = useState([]);
  const [loading, setLoading] = useState(Boolean(userId));
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(false);
  const current = useRef(null);

  const load = useCallback(async (offset) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setLoading(true);
    setError(false);
    try {
      const page = await getMealHistory(userId, { offset, signal: controller.signal });
      if (controller.signal.aborted) return;
      setStored(previous => offset ? [...previous, ...page.meals] : page.meals);
      setHasMore(page.hasMore);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) load(0);
    return () => current.current?.abort();
  }, [load, userId]);

  // A just-saved meal may also be present in a page returned by the server.
  const byId = new Map(stored.map(entry => [entry.mealId, entry]));
  for (const entry of sessionEntries) byId.set(entry.mealId, entry);
  const entries = Array.from(byId.values()).sort((a, b) =>
    (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0)
  );
  return { entries, loading, error, hasMore, loadMore: () => load(stored.length) };
}
