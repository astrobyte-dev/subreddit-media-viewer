
export default function LibraryCollections({ activeSection, onClose, savedSearches, recentSearches, onSaveSearch, onApplySearch, onRemoveSaved, onRemoveRecent, favorites, onOpenFavorite, onRemoveFavorite, onClearFavorites, savedSubreddits, onPickSavedSubreddit, onRemoveSavedSubreddit }) {
  return <>
          {activeSection === 'subs' && (
            <div className="drawer-section">
              {savedSubreddits.length > 0 ? (
                <div className="drawer-search-list">
                  {savedSubreddits.map((sub) => (
                    <div key={sub.name} className="drawer-search-item">
                      <button type="button" className="drawer-search-btn" onClick={() => { onPickSavedSubreddit?.(sub.name); onClose(); }} title={sub.title || sub.name}>
                        r/{sub.name}{sub.title ? ` — ${sub.title}` : ''}
                      </button>
                      <button type="button" className="drawer-dismiss" onClick={() => onRemoveSavedSubreddit?.(sub.name)} aria-label={`Remove r/${sub.name}`}>×</button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="drawer-empty">No saved subreddits yet. Search for any subreddit and tap the ★ to save it here.</p>
              )}
            </div>
          )}

          {activeSection === 'saved' && (
            <div className="drawer-section">
              <button type="button" className="drawer-save-btn" onClick={onSaveSearch}>Save current search</button>
              {savedSearches.length > 0 ? (
                <div className="drawer-search-list">
                  {savedSearches.map((item) => (
                    <div key={item.id} className="drawer-search-item">
                      <button type="button" className="drawer-search-btn" onClick={() => { onApplySearch(item); onClose(); }}>{item.label}</button>
                      <button type="button" className="drawer-dismiss" onClick={() => onRemoveSaved(item.id)} aria-label={`Remove ${item.label}`}>×</button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="drawer-empty">No saved searches yet. Save a search from the Filters tab to recall it later.</p>
              )}
            </div>
          )}

          {activeSection === 'recent' && (
            <div className="drawer-section">
              {recentSearches.length > 0 ? (
                <div className="drawer-search-list">
                  {recentSearches.map((item) => (
                    <div key={item.id} className="drawer-search-item">
                      <button type="button" className="drawer-search-btn" onClick={() => { onApplySearch(item); onClose(); }}>{item.label}</button>
                      <button type="button" className="drawer-dismiss" onClick={() => onRemoveRecent(item.id)} aria-label={`Remove ${item.label}`}>×</button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="drawer-empty">No recent searches yet.</p>
              )}
            </div>
          )}

          {activeSection === 'favorites' && (
            <div className="drawer-section">
              {favorites?.length > 0 ? (
                <>
                  <div className="drawer-favorites-head">
                    <span className="drawer-empty">{favorites.length} saved post{favorites.length === 1 ? '' : 's'}</span>
                    <button type="button" className="drawer-text-btn" onClick={() => {
                      if (window.confirm(`Clear all ${favorites.length} favorites?`)) onClearFavorites?.();
                    }}>Clear all</button>
                  </div>
                  <div className="drawer-favorites-list">
                    {favorites.map((fav) => (
                      <div key={fav.id} className="drawer-favorite-item">
                        <button
                          type="button"
                          className="drawer-favorite-btn"
                          onClick={() => { onOpenFavorite?.(fav); onClose(); }}
                          title={fav.title}
                        >
                          {fav.thumbnail ? (
                            <img src={fav.thumbnail} alt="" className="drawer-favorite-thumb" loading="lazy" />
                          ) : (
                            <div className="drawer-favorite-thumb drawer-favorite-thumb-empty" aria-hidden="true" />
                          )}
                          <div className="drawer-favorite-meta">
                            <span className="drawer-favorite-title">{fav.title || 'Untitled'}</span>
                            <span className="drawer-favorite-sub">{fav.subreddit ? `r/${fav.subreddit}` : fav.author || ''}</span>
                          </div>
                        </button>
                        <button type="button" className="drawer-dismiss" onClick={() => onRemoveFavorite?.(fav.id)} aria-label="Remove favorite">×</button>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="drawer-empty">No favorites yet. Tap the heart on any card or post to save it here.</p>
              )}
            </div>
          )}

  </>;
}
