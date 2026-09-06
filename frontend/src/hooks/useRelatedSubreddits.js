import { useEffect, useState } from 'react';
import { fetchRelatedSubreddits } from '../utils/api';
import { NSFW_DIRECTORY } from '../utils/nsfwDirectory';

const sessionCache = new Map();

function getLocalRelated(subreddit) {
  if (!subreddit || subreddit.includes('+')) return [];
  const key = subreddit.toLowerCase();
  const matchingCategories = NSFW_DIRECTORY.filter((section) =>
    section.items.some((name) => name.toLowerCase() === key)
  );
  if (matchingCategories.length === 0) return [];
  const seen = new Set([key]);
  const out = [];
  for (const section of matchingCategories) {
    for (const name of section.items) {
      const k = name.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ name, title: section.category, source: 'local', subscribers: 0 });
      if (out.length >= 12) break;
    }
    if (out.length >= 12) break;
  }
  return out;
}

export function useRelatedSubreddits(subreddit) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    setLoading(false);
    if (!subreddit || subreddit.includes('+')) {
      setItems([]);
      return undefined;
    }

    const local = getLocalRelated(subreddit);
    const key = subreddit.toLowerCase();

    if (sessionCache.get(key)?.expiresAt > Date.now()) {
      const cached = sessionCache.get(key);
      setItems(cached.items);
      return undefined;
    }

    setItems(local);
    setLoading(true);
    let cancelled = false;
    const controller = new AbortController();

    fetchRelatedSubreddits(subreddit, { signal: controller.signal })
      .then((payload) => {
        if (cancelled) return;
        const remote = (payload?.items || []).map((s) => ({ ...s, source: 'reddit' }));
        const seen = new Set([key]);
        const merged = [];
        // Interleave: take remote first (2), then local (1), then remote (2), etc.
        // Simpler: prefer remote, fall back to local, dedupe.
        for (const r of remote) {
          const k = r.name.toLowerCase();
          if (seen.has(k)) continue;
          seen.add(k);
          merged.push(r);
        }
        for (const l of local) {
          const k = l.name.toLowerCase();
          if (seen.has(k)) continue;
          seen.add(k);
          merged.push(l);
        }
        const final = merged.slice(0, 18);
        if (sessionCache.size >= 100) sessionCache.delete(sessionCache.keys().next().value);
        sessionCache.set(key, { items: final, expiresAt: Date.now() + 30 * 60 * 1000 });
        setItems(final);
      })
      .catch(error => {
        if (!cancelled) { setItems(local); setError(error.message); }
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; controller.abort(); };
  }, [subreddit]);

  return { items, loading, error };
}
