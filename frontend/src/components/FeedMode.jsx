import { useMemo, useRef, useState } from 'react';
import FeedItem from './FeedItem';
import { computeFeedWindow } from '../utils/feedWindow';
import { isFeedRenderable } from '../utils/media';
import '../styles/feed.css';

function FeedMode({ items: allItems }) {
  const containerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const items = useMemo(() => allItems.filter(isFeedRenderable), [allItems]);

  // Each item is exactly one viewport tall with mandatory snap, so the
  // active index is plain division; no IntersectionObserver needed.
  function handleScroll() {
    const node = containerRef.current;
    if (!node || node.clientHeight === 0) return;
    const index = Math.round(node.scrollTop / node.clientHeight);
    setActiveIndex(Math.max(0, Math.min(items.length - 1, index)));
  }

  const { start, end } = computeFeedWindow(activeIndex, items.length);

  return (
    <div
      className="feed-mode"
      role="region"
      aria-label="Feed mode"
      ref={containerRef}
      onScroll={handleScroll}
    >
      {items.map((item, index) =>
        index >= start && index <= end ? (
          <FeedItem key={item.id} item={item} isActive={index === activeIndex} />
        ) : (
          <div key={item.id} className="feed-item" aria-hidden="true" />
        )
      )}
    </div>
  );
}

export default FeedMode;
