const REDDIT_TIME_RANGES = ['hour', 'day', 'week', 'month', 'year', 'all'];
const REDDIT_SEARCH_SCOPES = [
  { value: 'title', label: 'Title only' },
  { value: 'title_flair', label: 'Title + flair' },
  { value: 'post', label: 'Full post' }
];
const MIN_SCORE_OPTIONS = [0, 25, 100, 250, 500, 1000, 2500];


export default function LibraryFilters({ activeSection, source, onAdvanced, redditFilters, redditAvailableFlairs, includeNsfw, mediaFilter, order, onRedditFilterChange, onNsfwToggle, onMediaFilterChange, onOrderChange, durationMin, durationMax, onDurationChange }) {
  return <>
          {activeSection === 'filters' && (
            <div className="drawer-section">
              <button type="button" className="drawer-save-btn" onClick={onAdvanced}>Advanced media filters</button>
              <p className="drawer-empty">Filters apply as you browse. Advanced media filters include duration, quality, audio and required words.</p>
              <div className="drawer-field">
                <label>Media type</label>
                <div className="drawer-pill-group">
                  {['all', 'images', 'videos', 'audio'].map((v) => (
                    <button key={v} type="button" className={`drawer-pill ${mediaFilter === v ? 'active' : ''}`} onClick={() => onMediaFilterChange(v)}>
                      {v.charAt(0).toUpperCase() + v.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="drawer-field">
                <label htmlFor="drawer-order">Order</label>
                <select id="drawer-order" className="drawer-select" value={order} onChange={(e) => onOrderChange(e.target.value)}>
                  <option value="source">Source order (recommended)</option>
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="score">Top score</option>
                  <option value="comments">Most comments</option>
                  <option value="balanced">Balanced (hot)</option>
                  <option value="longest">Longest video</option>
                  <option value="shortest">Shortest video</option>
                  <option value="random">Random shuffle</option>
                </select>
              </div>

              {(mediaFilter === 'videos' || mediaFilter === 'all') && (
                <div className="drawer-field">
                  <label>Video duration (seconds)</label>
                  <div className="drawer-range-row">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      aria-label="Minimum duration in seconds" placeholder="min"
                      className="drawer-input drawer-range-input"
                      value={durationMin ?? ''}
                      onChange={(e) => onDurationChange?.('min', e.target.value === '' ? null : Math.max(0, Number(e.target.value)))}
                    />
                    <span className="drawer-range-sep">–</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      aria-label="Maximum duration in seconds" placeholder="max"
                      className="drawer-input drawer-range-input"
                      value={durationMax ?? ''}
                      onChange={(e) => onDurationChange?.('max', e.target.value === '' ? null : Math.max(0, Number(e.target.value)))}
                    />
                  </div>
                  <div className="drawer-pill-group" style={{ marginTop: 6 }}>
                    {[
                      { label: 'Any', min: null, max: null },
                      { label: '<15s', min: null, max: 15 },
                      { label: '15-60s', min: 15, max: 60 },
                      { label: '1-5m', min: 60, max: 300 },
                      { label: '>5m', min: 300, max: null }
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className={`drawer-pill ${durationMin === preset.min && durationMax === preset.max ? 'active' : ''}`}
                        onClick={() => {
                          onDurationChange?.('min', preset.min);
                          onDurationChange?.('max', preset.max);
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {source === 'reddit' && <>
              <div className="drawer-field">
                <label htmlFor="drawer-keyword">Keyword</label>
                <input id="drawer-keyword" type="text" className="drawer-input" value={redditFilters.keyword} placeholder="Keyword in subreddit" onChange={(e) => onRedditFilterChange('keyword', e.target.value)} />
              </div>

              <div className="drawer-field">
                <label htmlFor="drawer-time">Time range</label>
                <select id="drawer-time" className="drawer-select" value={redditFilters.timeRange} onChange={(e) => onRedditFilterChange('timeRange', e.target.value)}>
                  {REDDIT_TIME_RANGES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <div className="drawer-field">
                <label htmlFor="drawer-scope">Search scope</label>
                <select id="drawer-scope" className="drawer-select" value={redditFilters.searchScope} onChange={(e) => onRedditFilterChange('searchScope', e.target.value)}>
                  {REDDIT_SEARCH_SCOPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>

              <div className="drawer-field">
                <label htmlFor="drawer-flair">Flair</label>
                <select id="drawer-flair" className="drawer-select" value={redditFilters.flair} onChange={(e) => onRedditFilterChange('flair', e.target.value)}>
                  <option value="">All flairs</option>
                  {redditAvailableFlairs.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>

              <div className="drawer-field">
                <label htmlFor="drawer-include">Include terms</label>
                <input id="drawer-include" type="text" className="drawer-input" value={redditFilters.includeTerms} placeholder="Comma separated" onChange={(e) => onRedditFilterChange('includeTerms', e.target.value)} />
              </div>

              <div className="drawer-field">
                <label htmlFor="drawer-exclude">Exclude terms</label>
                <input id="drawer-exclude" type="text" className="drawer-input" value={redditFilters.excludeTerms} placeholder="Comma separated" onChange={(e) => onRedditFilterChange('excludeTerms', e.target.value)} />
              </div>

              <div className="drawer-field">
                <label htmlFor="drawer-score">Min score</label>
                <select id="drawer-score" className="drawer-select" value={redditFilters.minScore} onChange={(e) => onRedditFilterChange('minScore', Number(e.target.value))}>
                  {MIN_SCORE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <div className="drawer-toggles">
                <label className="drawer-toggle">
                  <input type="checkbox" checked={includeNsfw} onChange={(e) => onNsfwToggle(e.target.checked)} />
                  <span>Include NSFW</span>
                </label>
                <label className="drawer-toggle">
                  <input type="checkbox" checked={redditFilters.onlyRedditHosted} onChange={(e) => onRedditFilterChange('onlyRedditHosted', e.target.checked)} />
                  <span>Reddit-hosted only</span>
                </label>
                <label className="drawer-toggle">
                  <input type="checkbox" checked={redditFilters.suppressDuplicates} onChange={(e) => onRedditFilterChange('suppressDuplicates', e.target.checked)} />
                  <span>Suppress duplicates</span>
                </label>
              </div>
              </>}
            </div>
          )}

  </>;
}
