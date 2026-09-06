import { useEffect, useState } from 'react';
import { searchSubreddits } from '../utils/api';

export function useSubredditSearch(query, open) {
  const [state, setState] = useState({ items: [], loading: false, error: '' });
  useEffect(() => {
    const q = query.trim().replace(/^r\//i, '');
    const controller = new AbortController();
    if (!open || q.length < 2) {
      setState({ items: [], loading: false, error: '' });
      return undefined;
    }
    setState({ items: [], loading: true, error: '' });
    searchSubreddits({ query: q, limit: 8, signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setState({ items: data.items || [], loading: false, error: '' });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ items: [], loading: false, error: error.message });
    });
    return () => controller.abort();
  }, [query, open]);
  return state;
}
