import SearchBar from './SearchBar';
import SourceToggle from './SourceToggle';

const SORTS = {
  reddit: [['hot', 'Hot'], ['new', 'New'], ['top', 'Top']],
  eporner: [['most-popular', 'Popular'], ['top-rated', 'Top rated'], ['top-weekly', 'Top week'], ['top-monthly', 'Top month'], ['latest', 'Latest'], ['longest', 'Longest'], ['shortest', 'Shortest']],
  youtube: [['relevance', 'Relevance'], ['date', 'Newest'], ['rating', 'Top rated'], ['viewCount', 'Most viewed']],
  coomer: [['newest', 'Newest'], ['popular', 'By creator']]
};

export default function TopBar(props) {
  const { source, onSourceChange, onSearch, initialQuery, onDrawerOpen, onOpenAdvanced, advancedFilterCount, onEnterFeed } = props;
  const [sort, onSort] = source === 'eporner' ? [props.epornerOrder, props.onEpornerOrderChange]
    : source === 'youtube' ? [props.youtubeOrder, props.onYoutubeOrderChange]
    : source === 'coomer' ? [props.coomerSort, props.onCoomerSortChange] : [props.sort, props.onSortChange];
  return <header className="topbar">
    <div className="topbar-left"><span className="topbar-logo"><span aria-hidden="true" className="brand-mark">n</span>Nightfeed</span></div>
    {source === 'reddit' ? <SearchBar initialQuery={initialQuery} recentSearches={props.recentSearches} savedSearches={props.savedSearches}
      hiddenSubreddits={props.hiddenSubreddits} savedSubreddits={props.savedSubreddits} onSubmitSubreddit={onSearch}
      onPickCategory={props.onPickCategory} onApplySearch={props.onApplySearch} onToggleSaveSubreddit={props.onToggleSaveSubreddit} isSubredditSaved={props.isSubredditSaved} />
      : <form className="searchbar" role="search" onSubmit={(event) => { event.preventDefault(); onSearch(event.currentTarget.elements.q.value.trim()); }}>
        <div className="searchbar-input-wrap"><input key={`${source}:${initialQuery}`} name="q" type="search" className="searchbar-input" defaultValue={initialQuery} aria-label={`Search ${source}`} placeholder={`Search ${source}`} /><button className="plain-search-submit" type="submit" aria-label="Search">↵</button></div>
      </form>}
    <div className="topbar-right">
      <SourceToggle value={source} onChange={onSourceChange} />
      <select className="topbar-sort-select" value={sort} onChange={(event) => onSort(event.target.value)} aria-label="Sort posts">{SORTS[source]?.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <button type="button" className="topbar-icon-btn desktop-action" onClick={onOpenAdvanced} aria-label="Advanced search" title="Advanced search">⚑{advancedFilterCount > 0 && <span className="topbar-filter-badge">{advancedFilterCount}</span>}</button>
      <button type="button" className="topbar-feed desktop-action" onClick={onEnterFeed} aria-label="Enter feed mode">▶ Feed</button>
      <button type="button" className="topbar-hamburger" onClick={onDrawerOpen} aria-label="Open menu" title="Library & preferences"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg></button>
    </div>
  </header>;
}
