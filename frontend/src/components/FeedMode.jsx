import { useEffect, useMemo, useRef, useState } from 'react';
import FeedItem from './FeedItem';
import CommentsSheet from './CommentsSheet';
import { computeFeedWindow } from '../utils/feedWindow';
import { isFeedRenderable } from '../utils/media';
import '../styles/feed.css';

export default function FeedMode({ items: allItems, onToggleFavorite, isFavorited, onLoadMore, after, loading, error, onRetry }) {
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const items = useMemo(() => allItems.filter(isFeedRenderable), [allItems]);
  const active = items[Math.min(activeIndex, items.length - 1)];
  const exit = () => window.history.back();
  function handleScroll() {
    const node = containerRef.current;
    if (!node?.clientHeight) return;
    setActiveIndex(Math.max(0, Math.min(items.length - 1, Math.round(node.scrollTop / node.clientHeight))));
  }
  function move(direction) {
    const node = containerRef.current;
    if (!node) return;
    node.scrollTo({ top: Math.max(0, Math.min(items.length - 1, activeIndex + direction)) * node.clientHeight, behavior: 'instant' });
  }
  useEffect(() => {
    if (items.length > 0 && after && activeIndex >= items.length - 3 && !error) onLoadMore?.();
  }, [after, activeIndex, items.length, error, onLoadMore]);
  useEffect(() => {
    function key(event) {
      if (commentsOpen || event.defaultPrevented || event.target.closest('input, textarea, select')) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); move(event.key === 'ArrowDown' ? 1 : -1); }
    }
    function visibility() { if (document.hidden) playerRef.current?.pause(); }
    function resize() {
      const node = containerRef.current;
      if (node) node.scrollTop = activeIndex * node.clientHeight;
    }
    window.addEventListener('keydown', key);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', visibility);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', visibility); };
  });
  const { start, end } = computeFeedWindow(activeIndex, items.length);
  return <>
    <div className="feed-mode" role="region" aria-label="Feed mode" ref={containerRef} onScroll={handleScroll} style={{ overflowY: commentsOpen ? 'hidden' : 'auto' }}>
      {items.map((item, index) => index >= start && index <= end
        ? <FeedItem key={item.id} item={item} isActive={index === activeIndex && !commentsOpen} playerRef={index === activeIndex ? playerRef : undefined} muted={muted} onMutedChange={setMuted} />
        : <div key={item.id} className="feed-item" aria-hidden="true" />)}
    </div>
    <div className="feed-top"><button type="button" onClick={exit} aria-label="Exit feed">← Browse</button><span>{items.length ? `${activeIndex + 1} / ${items.length}` : 'Feed'}</span></div>
    {!active && <div className="feed-empty" role="status"><p>{loading ? 'Loading your feed…' : error || 'No playable items in this selection.'}</p>{error && <button type="button" onClick={onRetry}>Retry feed</button>}<button type="button" onClick={exit}>Back to browsing</button></div>}
    {active && <div className="feed-controls">
      <div className="feed-caption"><span>{active.subreddit ? `r/${active.subreddit}` : active.author || active.source}</span><p>{active.title}</p></div>
      <div className="feed-actions">
        <button type="button" onClick={() => move(-1)} disabled={activeIndex === 0} aria-label="Previous item">↑</button>
        <button type="button" onClick={() => move(1)} disabled={activeIndex >= items.length - 1} aria-label="Next item">↓</button>
        {active.type === 'video' && <><button type="button" onClick={() => playerRef.current?.togglePlay()} aria-label="Play or pause">Play / pause</button><button type="button" onClick={() => setMuted((value) => !value)} aria-pressed={!muted}>{muted ? 'Sound off' : 'Sound on'}</button></>}
        {onToggleFavorite && <button type="button" onClick={() => onToggleFavorite(active)} aria-pressed={Boolean(isFavorited?.(active.id))} aria-label={isFavorited?.(active.id) ? 'Remove from favorites' : 'Save to favorites'}>{isFavorited?.(active.id) ? '♥' : '♡'}</button>}
        {active.source === 'reddit' && <button type="button" onClick={() => setCommentsOpen(true)}>Comments</button>}
      </div>
      {error && <button type="button" className="feed-retry" onClick={onRetry}>{error} · Retry</button>}
    </div>}
    {commentsOpen && active && <CommentsSheet permalink={active.permalink} onClose={() => setCommentsOpen(false)} />}
  </>;
}
