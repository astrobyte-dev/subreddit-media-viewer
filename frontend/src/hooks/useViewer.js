import { useCallback, useEffect, useRef, useState } from 'react';

export function useViewer() {
  const [post, setPost] = useState(null);
  const openRef = useRef(false);
  useEffect(() => {
    const onBack = () => { openRef.current = false; setPost(null); };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);
  const select = useCallback((next) => {
    if (next && !openRef.current) history.pushState({ ...history.state, nightfeedViewer: true }, '', window.location.href);
    if (!next && openRef.current && history.state?.nightfeedViewer) history.back();
    openRef.current = Boolean(next);
    setPost(next);
  }, []);
  return [post, select];
}
