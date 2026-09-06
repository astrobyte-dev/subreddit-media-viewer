
export default function LibraryPreferences({ activeSection, hiddenSubreddits, theme, onThemeChange, density, onDensityChange, hiddenAuthors, onUnhideAuthor, onUnhideSubreddit }) {
  return <>
          {activeSection === 'blocked' && (
            <div className="drawer-section">
              {hiddenAuthors.length === 0 && hiddenSubreddits.length === 0 ? (
                <p className="drawer-empty">Nothing hidden yet. Use the ⋯ menu on any card to hide an author or subreddit.</p>
              ) : (
                <>
                  {hiddenAuthors.length > 0 && (
                    <div className="drawer-field">
                      <label>Hidden authors</label>
                      <div className="drawer-search-list">
                        {hiddenAuthors.map((a) => (
                          <div key={a} className="drawer-search-item">
                            <span className="drawer-search-btn" style={{ cursor: 'default' }}>u/{a}</span>
                            <button type="button" className="drawer-dismiss" onClick={() => onUnhideAuthor?.(a)} aria-label={`Unhide u/${a}`}>×</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {hiddenSubreddits.length > 0 && (
                    <div className="drawer-field">
                      <label>Hidden subreddits</label>
                      <div className="drawer-search-list">
                        {hiddenSubreddits.map((s) => (
                          <div key={s} className="drawer-search-item">
                            <span className="drawer-search-btn" style={{ cursor: 'default' }}>r/{s}</span>
                            <button type="button" className="drawer-dismiss" onClick={() => onUnhideSubreddit?.(s)} aria-label={`Unhide r/${s}`}>×</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeSection === 'settings' && (
            <div className="drawer-section">
              <div className="drawer-field">
                <label>Theme</label>
                <div className="drawer-pill-group">
                  {['dark', 'light', 'system'].map((t) => (
                    <button key={t} type="button" className={`drawer-pill ${theme === t ? 'active' : ''}`} onClick={() => onThemeChange?.(t)}>
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="drawer-field">
                <label>Grid density</label>
                <div className="drawer-pill-group">
                  {[
                    { v: 'compact', l: 'Compact' },
                    { v: 'comfortable', l: 'Comfortable' },
                    { v: 'large', l: 'Large' }
                  ].map((d) => (
                    <button key={d.v} type="button" className={`drawer-pill ${density === d.v ? 'active' : ''}`} onClick={() => onDensityChange?.(d.v)}>
                      {d.l}
                    </button>
                  ))}
                </div>
              </div>

              <p className="drawer-empty">Preferences are saved on this device. Reddit filters and source searches appear in the URL. Copy the address bar to share or bookmark a feed.</p>
            </div>
          )}
  </>;
}
