import BrowseResults from './components/BrowseResults';
import { useDebounced } from './hooks/useDebounced';
import { useBrowseHistory } from './hooks/useBrowseHistory';
import { LAST_SUBREDDIT_KEY, LAST_REDDIT_FILTERS_KEY, REDDIT_SAVED_SEARCHES_KEY, REDDIT_RECENT_SEARCHES_KEY, HIDDEN_SUBREDDITS_KEY, MEDIA_PAGE_SIZE, DEFAULT_REDDIT_FILTERS, parseStoredJson, makeSearchLabel, getInitialSubreddit, getInitialFilters, getInitialSort, getInitialMediaFilter, getInitialOrder, getInitialSource, getInitialEpornerQuery } from './utils/browseState';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMediaListing } from './hooks/useMediaListing';
import { filterMedia, orderMedia } from './utils/selectMedia';
import TopBar from './components/TopBar';
import BrowseContext from './components/BrowseContext';
import MobileNav from './components/MobileNav';
import { useViewer } from './hooks/useViewer';
import Drawer from './components/Drawer';
import LightboxModal from './components/LightboxModal';
import MediaTypeToggle from './components/MediaTypeToggle';
import AdvancedSearch, { DEFAULT_ADVANCED, countActiveFilters } from './components/AdvancedSearch';
import ActiveFiltersStrip from './components/ActiveFiltersStrip';
import FeedMode from './components/FeedMode';
import FeedExitGesture from './components/FeedExitGesture';
import { ToastProvider, useToast } from './components/Toast';
import { useFavorites } from './hooks/useFavorites';
import { useSavedSubreddits } from './hooks/useSavedSubreddits';
import { useHiddenAuthors } from './hooks/useBlockList';
import { usePreferences } from './hooks/usePreferences';
import { getInitialUrlState, useSyncUrlState } from './hooks/useUrlState';
import { useMode } from './hooks/useMode';
import {
  fetchRedditUserMedia,
  fetchSubredditMedia,
  fetchEpornerMedia,
  fetchYouTubeMedia,
  fetchCoomerMedia
} from './utils/api';

function AppShell() {
  const toast = useToast();
  const { theme, setTheme, density, setDensity } = usePreferences();
  const { favorites, isFavorited, toggle: toggleFavorite, remove: removeFavorite, clearAll: clearFavorites } = useFavorites();
  const { saved: savedSubreddits, isSaved: isSubredditSaved, toggle: toggleSavedSubreddit, remove: removeSavedSubreddit } = useSavedSubreddits();
  const { hidden: hiddenAuthors, isHidden: isAuthorHidden, hide: hideAuthor, unhide: unhideAuthor } = useHiddenAuthors();
  const [source, setSource] = useState(getInitialSource);
  const [epornerQuery, setEpornerQuery] = useState(getInitialEpornerQuery);
  const [epornerOrder, setEpornerOrder] = useState('most-popular');
  const [youtubeQuery, setYoutubeQuery] = useState(() => {
    if (getInitialUrlState().yq !== undefined) return getInitialUrlState().yq;
    try { return localStorage.getItem('subreddit-media-viewer:youtube-query') || 'asmr'; } catch { return 'asmr'; }
  });
  const [youtubeOrder, setYoutubeOrder] = useState('relevance');
  const [coomerQuery, setCoomerQuery] = useState(() => {
    if (getInitialUrlState().cq !== undefined) return getInitialUrlState().cq;
    try { return localStorage.getItem('subreddit-media-viewer:coomer-query') || 'feet'; } catch { return 'feet'; }
  });
  const [coomerSort, setCoomerSort] = useState('newest');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [advanced, setAdvanced] = useState(() => {
    try {
      const stored = localStorage.getItem('subreddit-media-viewer:advanced');
      return stored ? { ...DEFAULT_ADVANCED, ...JSON.parse(stored) } : DEFAULT_ADVANCED;
    } catch { return DEFAULT_ADVANCED; }
  });

  const { durationMin, durationMax } = advanced;
  const [subreddit, setSubreddit] = useState(getInitialSubreddit);
  const [authorView, setAuthorView] = useState(() => getInitialUrlState().u ? { source: 'reddit', username: getInitialUrlState().u } : null);
  const [sort, setSort] = useState(getInitialSort);
  const [includeNsfw, setIncludeNsfw] = useState(() => getInitialUrlState().nsfw !== '0');
  const [mediaFilter, setMediaFilter] = useState(getInitialMediaFilter);
  const [order, setOrder] = useState(getInitialOrder);
  const coomerType = source === 'coomer' ? ({ images: 'image', videos: 'video', audio: 'audio' }[mediaFilter] || 'all') : 'all';
  const [redditFilters, setRedditFilters] = useState(getInitialFilters);
  const [redditSavedSearches, setRedditSavedSearches] = useState(() => parseStoredJson(REDDIT_SAVED_SEARCHES_KEY, []));
  const [redditRecentSearches, setRedditRecentSearches] = useState(() => parseStoredJson(REDDIT_RECENT_SEARCHES_KEY, []));
  const [hiddenSubreddits, setHiddenSubreddits] = useState(() => parseStoredJson(HIDDEN_SUBREDDITS_KEY, []));
  const [activePost, setActivePost] = useViewer();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerSection, setDrawerSection] = useState('favorites');
  function openDrawer(section = 'favorites') { setDrawerSection(section); setIsDrawerOpen(true); }
  const [activeCategory, setActiveCategory] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  const loadMoreSentinelRef = useRef(null);

  const urlState = useMemo(() => ({
    nsfw: includeNsfw ? '' : '0',
    src: source !== 'reddit' ? source : '',
    eq: source === 'eporner' ? epornerQuery : '',
    yq: source === 'youtube' ? youtubeQuery : '',
    cq: source === 'coomer' ? coomerQuery : '',
    r: source === 'reddit' && !authorView ? subreddit : '',
    u: authorView?.username || '',
    sort: sort !== 'hot' ? sort : '',
    media: mediaFilter !== 'videos' ? mediaFilter : '',
    order: order !== 'source' ? order : '',
    kw: redditFilters.keyword,
    inc: redditFilters.includeTerms,
    exc: redditFilters.excludeTerms,
    t: redditFilters.timeRange !== 'all' ? redditFilters.timeRange : '',
    scope: redditFilters.searchScope !== 'title' ? redditFilters.searchScope : '',
    flair: redditFilters.flair,
    score: redditFilters.minScore,
    hosted: redditFilters.onlyRedditHosted ? '1' : '',
    dup: redditFilters.suppressDuplicates ? '' : '0'
  }), [source, epornerQuery, youtubeQuery, coomerQuery, includeNsfw, subreddit, authorView, sort, mediaFilter, order, redditFilters]);

  useSyncUrlState(urlState);

  const { mode, setMode } = useMode();

  const currentSnapshot = useMemo(() => ({ subreddit, authorView, sort, includeNsfw, mediaFilter, order, redditFilters, source, epornerQuery, youtubeQuery, coomerQuery, epornerOrder, youtubeOrder, coomerSort, advanced }), [subreddit, authorView, sort, includeNsfw, mediaFilter, order, redditFilters, source, epornerQuery, youtubeQuery, coomerQuery, epornerOrder, youtubeOrder, coomerSort, advanced]);
  const browseHistory = useBrowseHistory(currentSnapshot);

  useEffect(() => { try { localStorage.setItem(LAST_SUBREDDIT_KEY, subreddit); } catch {} }, [subreddit]);
  useEffect(() => { try { localStorage.setItem('subreddit-media-viewer:media-filter', mediaFilter); } catch {} }, [mediaFilter]);
  useEffect(() => { try { localStorage.setItem('subreddit-media-viewer:source', source); } catch {} }, [source]);
  useEffect(() => { try { localStorage.setItem('subreddit-media-viewer:eporner-query', epornerQuery); } catch {} }, [epornerQuery]);
  useEffect(() => { try { localStorage.setItem('subreddit-media-viewer:advanced', JSON.stringify(advanced)); } catch {} }, [advanced]);
  useEffect(() => { try { localStorage.setItem('subreddit-media-viewer:youtube-query', youtubeQuery); } catch {} }, [youtubeQuery]);
  useEffect(() => { try { localStorage.setItem('subreddit-media-viewer:coomer-query', coomerQuery); } catch {} }, [coomerQuery]);
  useEffect(() => { try { localStorage.setItem(LAST_REDDIT_FILTERS_KEY, JSON.stringify(redditFilters)); } catch {} }, [redditFilters]);
  useEffect(() => { try { localStorage.setItem(REDDIT_SAVED_SEARCHES_KEY, JSON.stringify(redditSavedSearches)); } catch {} }, [redditSavedSearches]);
  useEffect(() => { try { localStorage.setItem(REDDIT_RECENT_SEARCHES_KEY, JSON.stringify(redditRecentSearches)); } catch {} }, [redditRecentSearches]);
  useEffect(() => { try { localStorage.setItem(HIDDEN_SUBREDDITS_KEY, JSON.stringify(hiddenSubreddits)); } catch {} }, [hiddenSubreddits]);

  const hiddenSubredditSet = useMemo(() => new Set(hiddenSubreddits.map((s) => String(s).toLowerCase())), [hiddenSubreddits]);

  function hideSubreddit(subredditName) {
    const normalized = String(subredditName || '').replace(/^r\//i, '').trim().toLowerCase();
    if (!normalized || normalized.includes('+')) return;
    setHiddenSubreddits((prev) => (prev.includes(normalized) ? prev : [...prev, normalized]));
  }

  function applyFeedSnapshot(snapshot) {
    if (!snapshot) return;
    setSource(snapshot.source);
    setEpornerQuery(snapshot.epornerQuery);
    setYoutubeQuery(snapshot.youtubeQuery);
    setCoomerQuery(snapshot.coomerQuery);
    setEpornerOrder(snapshot.epornerOrder);
    setYoutubeOrder(snapshot.youtubeOrder);
    setCoomerSort(snapshot.coomerSort);
    setAdvanced(snapshot.advanced);
    setActivePost(null);
    setSubreddit(snapshot.subreddit);
    setAuthorView(snapshot.authorView);
    setSort(snapshot.sort);
    setIncludeNsfw(snapshot.includeNsfw);
    setMediaFilter(snapshot.mediaFilter);
    setOrder(snapshot.order);
    setRedditFilters(snapshot.redditFilters);
  }

  function handleGoBack() { applyFeedSnapshot(browseHistory.go(-1)); }
  function handleGoForward() { applyFeedSnapshot(browseHistory.go(1)); }

  const requestFilters = useDebounced(redditFilters, 300);
  const fetchPage = useCallback(({ after, signal }) => {
    const shared = { after, signal, limit: MEDIA_PAGE_SIZE };
    if (source === 'eporner') return fetchEpornerMedia({ ...shared, query: epornerQuery || 'all', page: after ? Number(after) : 1, order: epornerOrder, perPage: MEDIA_PAGE_SIZE, include: advanced.include, exclude: advanced.exclude, performers: advanced.performers });
    if (source === 'youtube') return fetchYouTubeMedia({ ...shared, query: youtubeQuery || 'asmr', pageToken: after, order: youtubeOrder });
    if (source === 'coomer') return fetchCoomerMedia({ ...shared, query: coomerQuery, type: coomerType, sort: coomerSort });
    if (authorView) return fetchRedditUserMedia({ ...shared, username: authorView.username, sort, includeNsfw, timeRange: requestFilters.timeRange });
    return fetchSubredditMedia({ ...shared, subreddit, sort, includeNsfw, ...requestFilters });
  }, [source, epornerQuery, epornerOrder, youtubeQuery, youtubeOrder, coomerQuery, coomerSort, coomerType, authorView, subreddit, sort, includeNsfw, requestFilters, advanced.include, advanced.exclude, advanced.performers]);
  const { items, after, pagesLoaded, loading, loadingMore, error, loadMoreError, availableFlairs: redditAvailableFlairs, loadMore: handleLoadMore } = useMediaListing(fetchPage, reloadToken);
  useEffect(() => {
    if (source !== 'reddit' || authorView || loading || error) return;
    const label = makeSearchLabel(subreddit, redditFilters);
    setRedditRecentSearches((prev) => [{ id: label, label, subreddit, filters: redditFilters }, ...prev.filter((item) => item.id !== label)].slice(0, 8));
  }, [source, authorView, loading, error, subreddit, redditFilters]);

  const filteredItems = useMemo(() => filterMedia(items, { mediaFilter, redditFilters: source === 'reddit' ? redditFilters : DEFAULT_REDDIT_FILTERS, durationMin, durationMax, advanced, hiddenAuthors, isAuthorHidden, hiddenSubredditSet }),
    [items, source, mediaFilter, redditFilters, durationMin, durationMax, advanced, hiddenAuthors, isAuthorHidden, hiddenSubredditSet]);
  const displayItems = useMemo(() => orderMedia(filteredItems, order), [filteredItems, order]);

  const navigationItems = displayItems;

  const activeIndex = useMemo(() => {
    if (!activePost) return -1;
    return navigationItems.findIndex((item) => item.id === activePost.id);
  }, [navigationItems, activePost]);

  function openPreviousPost() {
    if (activeIndex < 0 || navigationItems.length === 0) return;
    setActivePost(navigationItems[(activeIndex - 1 + navigationItems.length) % navigationItems.length]);
  }

  function openNextPost() {
    if (activeIndex < 0 || navigationItems.length === 0) return;
    setActivePost(navigationItems[(activeIndex + 1) % navigationItems.length]);
  }

  function openFirstPost() {
    if (navigationItems.length === 0) return;
    setActivePost(navigationItems[0]);
  }

  function openLastPost() {
    if (navigationItems.length === 0) return;
    setActivePost(navigationItems[navigationItems.length - 1]);
  }

  useEffect(() => {
    const node = loadMoreSentinelRef.current;
    if (!node || !after || loading || loadingMore || loadMoreError || (!displayItems.length && pagesLoaded >= 3)) return undefined;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0]?.isIntersecting) handleLoadMore(); },
      { rootMargin: '900px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [after, loading, loadingMore, loadMoreError, handleLoadMore, displayItems.length, pagesLoaded, mode]);

  function handleSearch(value) {
    if (source === 'eporner') { setEpornerQuery(value); return; }
    if (source === 'youtube') { setYoutubeQuery(value || 'asmr'); return; }
    if (source === 'coomer') { setCoomerQuery(value || 'feet'); return; }
    setAuthorView(null);
    setActiveCategory('');
    setSubreddit(value);
  }

  function handleSourceChange(next) {
    if (next === source) return;
    setSource(next);
    setAuthorView(null);
    setActivePost(null);
  }

  function handleRedditFilterChange(key, value) {
    setAuthorView(null);
    setRedditFilters((prev) => ({ ...prev, [key]: value }));
  }

  function clearAllFilters() {
    setRedditFilters({ ...DEFAULT_REDDIT_FILTERS });
    setMediaFilter('all');
    setOrder('source');
    setAdvanced(DEFAULT_ADVANCED);
  }

  function handleSaveRedditSearch() {
    const id = `${subreddit}|${JSON.stringify(redditFilters)}`;
    const label = makeSearchLabel(subreddit, redditFilters);
    setRedditSavedSearches((prev) => [{ id, label, subreddit, filters: redditFilters }, ...prev.filter((item) => item.id !== id)].slice(0, 12));
    toast.show('Search saved');
  }

  function applyRedditSearch(search) {
    setAuthorView(null);
    setSource('reddit');
    setSubreddit(search.subreddit);
    setRedditFilters({ ...DEFAULT_REDDIT_FILTERS, ...search.filters });
  }

  function removeRedditSearch(id) {
    setRedditSavedSearches((prev) => prev.filter((item) => item.id !== id));
  }

  function removeRecentRedditSearch(id) {
    setRedditRecentSearches((prev) => prev.filter((item) => item.id !== id));
  }

  function handlePickNsfwSubreddit(name) {
    setAuthorView(null);
    setActiveCategory('');
    setIncludeNsfw(true);
    setSource('reddit');
    setSubreddit(name);
  }

  function handlePickNsfwCategory(categoryName, itemsInCategory) {
    if (!Array.isArray(itemsInCategory) || itemsInCategory.length === 0) return;
    const multireddit = itemsInCategory.join('+');
    setAuthorView(null);
    setSource('reddit');
    setActiveCategory(categoryName);
    setIncludeNsfw(true);
    setSubreddit(multireddit);
  }

  function handleOpenAuthorGallery(postItem) {
    if (!postItem?.author) return;
    setSource('reddit');
    setAuthorView({ source: 'reddit', username: postItem.author });
    setIncludeNsfw(true);
    setActivePost(null);
  }

  function handleToggleFavorite(post) {
    toggleFavorite(post);
  }

  function handleHideAuthor(author) {
    hideAuthor(author);
    toast.show(`Hidden u/${author}`);
  }

  function handleHideSubreddit(name) {
    hideSubreddit(name);
    toast.show(`Hidden r/${name}`);
  }

  async function handleCopyLink(post) {
    try {
      await navigator.clipboard.writeText(post.permalink);
      toast.show('Link copied');
    } catch {
      toast.show('Could not copy link', { variant: 'error' });
    }
  }

  function handleOpenInNewTab(post) {
    if (!post?.permalink) return;
    window.open(post.permalink, '_blank', 'noopener,noreferrer');
  }

  function handleToggleSaveSubreddit(entry) {
    const added = !isSubredditSaved(entry.name);
    toggleSavedSubreddit(entry);
    toast.show(added ? `Saved r/${entry.name}` : `Removed r/${entry.name}`);
  }

  function handleDurationChange(which, value) {
    setAdvanced((previous) => ({ ...previous, [which === 'min' ? 'durationMin' : 'durationMax']: value }));
  }

  function handleOpenFavorite(fav) {
    if (!fav) return;
    if (fav.mediaUrl || fav.videoUrl || fav.externalVideoEmbedUrl || fav.galleryItems?.length) { setActivePost(fav); return; }
    const enriched = displayItems.find((it) => it.id === fav.id);
    if (enriched) {
      setActivePost(enriched);
    } else if (typeof window !== 'undefined') {
      window.open(fav.permalink, '_blank', 'noopener');
    }
  }

  function handleRetry() {
    setReloadToken((n) => n + 1);
  }

  const hasNoResults = !loading && !error && displayItems.length === 0;
  const hasActiveFilter = redditFilters.keyword || redditFilters.flair || redditFilters.minScore > 0 ||
    redditFilters.includeTerms || redditFilters.excludeTerms || redditFilters.onlyRedditHosted ||
    mediaFilter !== 'all' || countActiveFilters(advanced) > 0 || durationMin != null || durationMax != null;

  const mediaCounts = useMemo(() => {
    let videos = 0;
    let images = 0;
    let audio = 0;
    for (const it of items) {
      if (it.type === 'video') videos++;
      else if (it.type === 'image' || it.type === 'gallery') images++;
      else if (it.type === 'audio') audio++;
    }
    return { videos, images, audio, all: items.length };
  }, [items]);

  if (mode === 'feed') {
    return (
      <FeedExitGesture onExit={() => setMode('grid')}>
        <FeedMode items={displayItems} onToggleFavorite={handleToggleFavorite} isFavorited={isFavorited} onLoadMore={handleLoadMore} after={after} loading={loading} error={error || loadMoreError} onRetry={error ? handleRetry : handleLoadMore} />
      </FeedExitGesture>
    );
  }

  return (
    <div className="app-shell-beeg">
      <a href="#main-content" className="skip-link">Skip to media</a>
      <TopBar
        sort={sort}
        onSearch={handleSearch}
        onSortChange={setSort}
        onDrawerOpen={() => openDrawer()}
        theme={theme}
        onThemeChange={setTheme}
        initialQuery={
          source === 'eporner' ? epornerQuery
          : source === 'youtube' ? youtubeQuery
          : source === 'coomer' ? coomerQuery
          : (authorView ? '' : subreddit)
        }
        recentSearches={redditRecentSearches}
        savedSearches={redditSavedSearches}
        hiddenSubreddits={hiddenSubreddits}
        savedSubreddits={savedSubreddits}
        onPickCategory={handlePickNsfwCategory}
        onApplySearch={applyRedditSearch}
        onToggleSaveSubreddit={handleToggleSaveSubreddit}
        isSubredditSaved={isSubredditSaved}
        source={source}
        onSourceChange={handleSourceChange}
        epornerOrder={epornerOrder}
        onEpornerOrderChange={setEpornerOrder}
        youtubeOrder={youtubeOrder}
        onYoutubeOrderChange={setYoutubeOrder}
        coomerSort={coomerSort}
        onCoomerSortChange={setCoomerSort}
        onOpenAdvanced={() => setAdvancedOpen(true)}
        advancedFilterCount={countActiveFilters(advanced)}
        onEnterFeed={() => setMode('feed')}
      />

      <BrowseContext source={source} subreddit={subreddit} authorView={authorView} activeCategory={activeCategory}
        hiddenSubreddits={hiddenSubreddits} onPickSubreddit={handlePickNsfwSubreddit} onPickCategory={handlePickNsfwCategory}
        onToggleSave={handleToggleSaveSubreddit} isSaved={isSubredditSaved} hiddenSet={hiddenSubredditSet} />

      <div className="media-type-toggle-bar">
        <MediaTypeToggle value={advanced.mediaType !== 'any' ? advanced.mediaType : mediaFilter} onChange={(value) => { setMediaFilter(value); setAdvanced((prev) => ({ ...prev, mediaType: 'any' })); }} counts={mediaCounts} />
        {source === 'reddit' && sort === 'top' && <select className="topbar-sort-select" aria-label="Top time range" value={redditFilters.timeRange} onChange={(event) => handleRedditFilterChange('timeRange', event.target.value)}>{['hour', 'day', 'week', 'month', 'year', 'all'].map((value) => <option key={value} value={value}>{value === 'all' ? 'All time' : `Past ${value}`}</option>)}</select>}
        <button type="button" className="browse-filter-button" onClick={() => openDrawer('filters')}>Filters{hasActiveFilter ? ' ?' : ''}</button>
      </div>

      <ActiveFiltersStrip
        adv={advanced}
        redditFilters={source === 'reddit' ? redditFilters : null}
        onRedditFilterChange={handleRedditFilterChange}
        onChange={setAdvanced}
        onOpenAdvanced={() => setAdvancedOpen(true)}
        onClearAll={clearAllFilters}
      />

      {advancedOpen && <AdvancedSearch
        open={advancedOpen}
        onClose={() => setAdvancedOpen(false)}
        source={source}
        value={advanced}
        onApply={(v) => setAdvanced(v)}
      />}

      {authorView && (
        <div className="state-box state-box-author">
          Viewing u/{authorView.username}&apos;s posts
          <button type="button" className="state-box-back" onClick={() => setAuthorView(null)}>Back to feed</button>
        </div>
      )}

      <BrowseResults loading={loading}
        error={error}
        handleRetry={handleRetry}
        hasNoResults={hasNoResults}
        hasActiveFilter={hasActiveFilter}
        clearAllFilters={clearAllFilters}
        displayItems={displayItems}
        setActivePost={setActivePost}
        isFavorited={isFavorited}
        handleToggleFavorite={handleToggleFavorite}
        handleHideAuthor={handleHideAuthor}
        handleHideSubreddit={handleHideSubreddit}
        handleCopyLink={handleCopyLink}
        handleOpenInNewTab={handleOpenInNewTab}
        after={after}
        loadingMore={loadingMore}
        loadMoreError={loadMoreError}
        handleLoadMore={handleLoadMore}
        loadMoreSentinelRef={loadMoreSentinelRef}
        openDrawer={openDrawer} />

      <MobileNav onFeed={() => setMode('feed')} onFilters={() => openDrawer('filters')} onLibrary={() => openDrawer()} filterCount={countActiveFilters(advanced)} disabled={loading || displayItems.length === 0} />
      <Drawer
        key={drawerSection}
        initialSection={drawerSection}
        source={source}
        onAdvanced={() => { setIsDrawerOpen(false); setAdvancedOpen(true); }}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        canGoBack={browseHistory.canBack}
        canGoForward={browseHistory.canForward}
        onGoBack={handleGoBack}
        onGoForward={handleGoForward}
        redditFilters={redditFilters}
        redditAvailableFlairs={redditAvailableFlairs}
        includeNsfw={includeNsfw}
        mediaFilter={mediaFilter}
        order={order}
        onRedditFilterChange={handleRedditFilterChange}
        onNsfwToggle={setIncludeNsfw}
        onMediaFilterChange={setMediaFilter}
        onOrderChange={setOrder}
        savedSearches={redditSavedSearches}
        recentSearches={redditRecentSearches}
        onSaveSearch={handleSaveRedditSearch}
        onApplySearch={applyRedditSearch}
        onRemoveSaved={removeRedditSearch}
        onRemoveRecent={removeRecentRedditSearch}
        subreddit={subreddit}
        hiddenSubreddits={hiddenSubreddits}
        onPickSubreddit={handlePickNsfwSubreddit}
        onPickCategory={(categoryItems) => handlePickNsfwCategory('', categoryItems)}
        favorites={favorites}
        onOpenFavorite={handleOpenFavorite}
        onRemoveFavorite={removeFavorite}
        onClearFavorites={clearFavorites}
        theme={theme}
        onThemeChange={setTheme}
        density={density}
        onDensityChange={setDensity}
        savedSubreddits={savedSubreddits}
        onPickSavedSubreddit={handlePickNsfwSubreddit}
        onRemoveSavedSubreddit={removeSavedSubreddit}
        hiddenAuthors={hiddenAuthors}
        onUnhideAuthor={unhideAuthor}
        onUnhideSubreddit={(name) => setHiddenSubreddits((prev) => prev.filter((s) => s.toLowerCase() !== name.toLowerCase()))}
        durationMin={durationMin}
        durationMax={durationMax}
        onDurationChange={handleDurationChange}
      />

      <LightboxModal
        post={activePost}
        onClose={() => setActivePost(null)}
        onPrevPost={openPreviousPost}
        onNextPost={openNextPost}
        onFirstPost={openFirstPost}
        onLastPost={openLastPost}
        onOpenAuthorGallery={handleOpenAuthorGallery}
        onOpenSubreddit={(name) => { setActivePost(null); handlePickNsfwSubreddit(name); }}
        canNavigate={navigationItems.length > 1}
        enableWheelNavigation={activePost?.type === 'video' && navigationItems.length > 1}
        isFavorited={activePost ? isFavorited(activePost.id) : false}
        onToggleFavorite={handleToggleFavorite}
      />
    </div>
  );
}

function App() {
  return (
    <ToastProvider>
      <AppShell />
    </ToastProvider>
  );
}

export default App;
