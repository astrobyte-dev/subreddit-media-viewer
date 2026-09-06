export default function MobileNav({ onFeed, onFilters, onLibrary, filterCount, disabled }) {
  return (
    <nav className="mobile-nav" aria-label="Browsing actions">
      <button type="button" onClick={() => { window.scrollTo({ top: 0 }); document.querySelector('.searchbar-input')?.focus(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><span>Search</span>
      </button>
      <button type="button" onClick={onFeed} disabled={disabled} aria-label="Enter feed mode">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="4"/><path d="m10 8 5 4-5 4z"/></svg><span>Feed</span>
      </button>
      <button type="button" onClick={onFilters}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/></svg><span>Filters{filterCount ? ` (${filterCount})` : ''}</span>
      </button>
      <button type="button" onClick={onLibrary}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span>Library</span>
      </button>
    </nav>
  );
}
