import { useEffect, useMemo, useRef, useState } from 'react';
import { getModalItems } from '../utils/media';
import { useDialog } from '../hooks/useDialog';
import ViewerMedia from './ViewerMedia';
import ViewerDetails from './ViewerDetails';
import CommentsSheet from './CommentsSheet';

export default function LightboxModal(props) {
  const { post, onClose } = props;
  const modalRef = useRef(null);
  const [muted, setMuted] = useState(null);
  useDialog(modalRef, Boolean(post), onClose);
  if (!post) return null;
  return <div className="modal-backdrop" onClick={onClose}>
    <div ref={modalRef} className="modal viewer" role="dialog" aria-modal="true" aria-label={post.title || 'Media viewer'} tabIndex={-1} onClick={(event) => event.stopPropagation()}>
      <ViewerSession key={post.id} {...props} muted={muted} onMutedChange={setMuted} />
    </div>
  </div>;
}

function ViewerSession({ post, onClose, onPrevPost, onNextPost, onFirstPost, onLastPost, onOpenAuthorGallery, onOpenSubreddit,
  canNavigate, enableWheelNavigation, isFavorited, onToggleFavorite, muted, onMutedChange }) {
  const [index, setIndex] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const playerRef = useRef(null);
  const wheelRef = useRef(0);
  const items = useMemo(() => getModalItems(post), [post]);
  const current = items[index];
  function move(direction) {
    const next = index + direction;
    if (next >= 0 && next < items.length) { setIndex(next); return; }
    if (canNavigate) { (direction > 0 ? onNextPost : onPrevPost)?.(); return; }
    if (items.length > 1) setIndex((next + items.length) % items.length);
  }
  useEffect(() => {
    function onKey(event) {
      if (showComments || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.code === 'Space' && event.target.closest('button, a, video, audio')) return;
      const actions = { ArrowRight: () => move(1), ArrowLeft: () => move(-1), Home: onFirstPost, End: onLastPost,
        ' ': () => playerRef.current?.togglePlay(), m: () => playerRef.current?.toggleMute(), f: () => playerRef.current?.toggleFullscreen() };
      const action = actions[event.key] || actions[event.key.toLowerCase()];
      if (action) { event.preventDefault(); action(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  function onWheel(event) {
    if (!enableWheelNavigation || Math.abs(event.deltaY) < 35 || Date.now() - wheelRef.current < 500) return;
    wheelRef.current = Date.now();
    move(event.deltaY > 0 ? 1 : -1);
  }
  return <>
    <header className="viewer-toolbar"><span>{items.length > 1 ? `${index + 1} / ${items.length}` : 'Nightfeed'}</span>
      <div><button type="button" onClick={() => move(-1)} disabled={!canNavigate && items.length < 2} aria-label="Previous post">←</button>
        <button type="button" onClick={() => move(1)} disabled={!canNavigate && items.length < 2} aria-label="Next post">→</button>
        <button type="button" onClick={onClose} aria-label="Close">✕</button></div>
    </header>
    <div className="viewer-stage" onWheel={onWheel}>
      <ViewerMedia key={index} current={current} post={post} playerRef={playerRef} muted={muted} onMutedChange={onMutedChange} />
    </div>
    <aside className="viewer-info">
      <ViewerDetails post={post} current={current} isFavorited={isFavorited} onToggleFavorite={onToggleFavorite}
        showComments={showComments} onComments={() => setShowComments((value) => !value)} onAuthor={onOpenAuthorGallery} onSubreddit={onOpenSubreddit} />
      {showComments && <CommentsSheet permalink={post.permalink} onClose={() => setShowComments(false)} />}
    </aside>
  </>;
}
