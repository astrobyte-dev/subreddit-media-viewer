import { useMemo, useState } from 'react';
import { NSFW_DIRECTORY } from '../utils/nsfwDirectory';
import { useDebounced } from '../hooks/useDebounced';

export default function LibraryDirectory({ activeSection, onClose, subreddit, onPickSubreddit, onPickCategory, hiddenSubreddits }) {
  const [nsfwQuery, setNsfwQuery] = useState('');
  const debouncedQuery = useDebounced(nsfwQuery, 200);

  const hiddenSet = useMemo(() => new Set((hiddenSubreddits || []).map((s) => s.toLowerCase())), [hiddenSubreddits]);

  const filteredDirectory = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return NSFW_DIRECTORY
      .map((section) => ({
        ...section,
        items: section.items.filter((name) => !hiddenSet.has(name.toLowerCase()))
      }))
      .filter((section) => section.items.length > 0)
      .map((section) => {
        if (!q) return section;
        return {
          ...section,
          items: section.items.filter((name) => name.toLowerCase().includes(q) || section.category.toLowerCase().includes(q))
        };
      })
      .filter((section) => section.items.length > 0);
  }, [debouncedQuery, hiddenSet]);

  return <>
          {activeSection === 'directory' && (
            <div className="drawer-section">
              <input
                className="drawer-input"
                type="search"
                placeholder="Filter subreddits..."
                value={nsfwQuery}
                onChange={(e) => setNsfwQuery(e.target.value)}
                aria-label="Filter subreddit directory"
              />
              <div className="drawer-directory">
                {filteredDirectory.length === 0 ? (
                  <p className="drawer-empty">No subreddits match "{debouncedQuery}".</p>
                ) : filteredDirectory.map((section) => {
                  const categoryFeed = section.items.join('+');
                  const isCategoryActive = subreddit?.toLowerCase() === categoryFeed.toLowerCase();
                  return (
                    <details key={section.category} open={debouncedQuery.length > 0 || isCategoryActive}>
                      <summary>
                        <button
                          type="button"
                          className={`drawer-category-btn ${isCategoryActive ? 'active' : ''}`}
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onPickCategory(section.items); onClose(); }}
                        >
                          {section.category}
                        </button>
                      </summary>
                      <div className="drawer-chip-list">
                        {section.items.map((name) => (
                          <button
                            key={`${section.category}-${name}`}
                            type="button"
                            className={`drawer-chip ${subreddit?.toLowerCase() === name.toLowerCase() ? 'active' : ''}`}
                            onClick={() => { onPickSubreddit(name); onClose(); }}
                          >
                            r/{name}
                          </button>
                        ))}
                      </div>
                    </details>
                  );
                })}
              </div>
            </div>
          )}

  </>;
}
