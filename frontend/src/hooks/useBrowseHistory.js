import { useEffect, useState } from 'react';

export function useBrowseHistory(snapshot) {
  const [history, setHistory] = useState(() => ({ entries: [snapshot], index: 0 }));
  useEffect(() => {
    setHistory((previous) => {
      if (JSON.stringify(previous.entries[previous.index]) === JSON.stringify(snapshot)) return previous;
      const entries = [...previous.entries.slice(0, previous.index + 1), snapshot].slice(-40);
      return { entries, index: entries.length - 1 };
    });
  }, [snapshot]);
  function go(direction) {
    const index = history.index + direction;
    if (index < 0 || index >= history.entries.length) return null;
    setHistory({ ...history, index });
    return history.entries[index];
  }
  return { canBack: history.index > 0, canForward: history.index < history.entries.length - 1, go };
}
