import SkeletonGrid from './SkeletonGrid';
import StateMessage from './StateMessage';
import ErrorBoundary from './ErrorBoundary';
import MediaGrid from './MediaGrid';

export default function BrowseResults({ loading, error, handleRetry, hasNoResults, hasActiveFilter, clearAllFilters, displayItems, setActivePost, isFavorited, handleToggleFavorite, handleHideAuthor, handleHideSubreddit, handleCopyLink, handleOpenInNewTab, after, loadingMore, loadMoreError, handleLoadMore, loadMoreSentinelRef, openDrawer }) {
  return (
      <main id="main-content" tabIndex={-1} className="content-main-beeg" aria-busy={loading ? 'true' : 'false'}>
        <ErrorBoundary>
          {loading && (
            <>
              <div className="sr-only" aria-live="polite">Loading media…</div>
              <SkeletonGrid count={12} />
            </>
          )}

          {!loading && error && (
            <StateMessage
              variant="error"
              title="Couldn't load this feed"
              message={error}
              primaryLabel="Try again"
              onPrimary={handleRetry}
              secondaryLabel="Browse categories"
              onSecondary={() => openDrawer('directory')}
            />
          )}

          {hasNoResults && (
            <StateMessage
              variant="empty"
              title="No posts to show"
              message={hasActiveFilter
                ? "Your filters might be too narrow. Try clearing them or broadening the time range."
                : "This feed didn't return any posts. Try a different subreddit or sort."}
              primaryLabel={hasActiveFilter ? 'Clear filters' : 'Browse categories'}
              onPrimary={hasActiveFilter ? clearAllFilters : () => openDrawer('directory')}
              secondaryLabel="Reload"
              onSecondary={handleRetry}
            />
          )}

          {!loading && !error && displayItems.length > 0 && (
            <MediaGrid
              items={displayItems}
              onOpen={setActivePost}
              isFavorited={isFavorited}
              onToggleFavorite={handleToggleFavorite}
              onHideAuthor={handleHideAuthor}
              onHideSubreddit={handleHideSubreddit}
              onCopyLink={handleCopyLink}
              onOpenInNewTab={handleOpenInNewTab}
            />
          )}

          {!loading && after && !loadingMore && !loadMoreError && <div className="load-more-row"><button type="button" className="state-panel-button" onClick={handleLoadMore}>Load more</button></div>}
          {!loading && after && !loadMoreError && <div ref={loadMoreSentinelRef} className="infinite-scroll-sentinel" aria-hidden="true" />}
          {loadingMore && (
            <div className="load-more-row" aria-live="polite">
              <span className="spinner" aria-hidden="true" />
              <span>Loading more…</span>
            </div>
          )}
          {loadMoreError && (
            <div className="load-more-row error" role="alert">
              <span>{loadMoreError}</span>
              <button type="button" className="state-panel-button primary" onClick={handleLoadMore}>Retry</button>
            </div>
          )}
        </ErrorBoundary>
      </main>

  );
}
