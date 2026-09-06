import { useCallback, useEffect, useRef, useState } from 'react';

const EMPTY = { items: [], after: null, pagesLoaded: 0, availableFlairs: [], loading: true, loadingMore: false, error: '', loadMoreError: '' };

export function useMediaListing(fetchPage, reloadToken = 0) {
  const [state, setState] = useState(EMPTY);
  const sessionRef = useRef(null);
  useEffect(() => {
    const session = { controller: new AbortController(), pending: false, after: null };
    sessionRef.current = session;
    setState(EMPTY);
    fetchPage({ after: null, signal: session.controller.signal }).then((data) => {
      if (session.controller.signal.aborted) return;
      session.after = data.after || null;
      setState({ ...EMPTY, ...data, after: session.after, pagesLoaded: 1, loading: false });
    }).catch((error) => {
      if (!session.controller.signal.aborted) setState({ ...EMPTY, loading: false, error: error.message || 'Unable to load media. Check your connection and try again.' });
    });
    return () => session.controller.abort();
  }, [fetchPage, reloadToken]);

  const loadMore = useCallback(async () => {
    const session = sessionRef.current;
    if (!session?.after || session.pending || session.controller.signal.aborted) return;
    session.pending = true;
    const cursor = session.after;
    setState((prev) => ({ ...prev, loadingMore: true, loadMoreError: '' }));
    try {
      const data = await fetchPage({ after: cursor, signal: session.controller.signal });
      if (session.controller.signal.aborted) return;
      session.after = data.after && String(data.after) !== String(cursor) ? data.after : null;
      setState((prev) => {
        const seen = new Set(prev.items.map((item) => item.id));
        const added = (data.items || []).filter((item) => {
          if (seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });
        return { ...prev, items: [...prev.items, ...added], after: session.after, pagesLoaded: prev.pagesLoaded + 1,
          availableFlairs: [...new Set([...prev.availableFlairs, ...(data.availableFlairs || [])])], loadingMore: false };
      });
    } catch (error) {
      if (!session.controller.signal.aborted) setState((prev) => ({ ...prev, loadingMore: false, loadMoreError: error.message || 'Unable to load more. Try again.' }));
    } finally {
      session.pending = false;
    }
  }, [fetchPage]);
  return { ...state, loadMore };
}
