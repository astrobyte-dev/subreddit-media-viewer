import { formatDuration, formatPostDate, formatScore } from '../utils/format';
import { canDownloadUrl, getTypeBadge } from '../utils/media';
import { useToast } from './Toast';

export default function ViewerDetails({ post, current, isFavorited, onToggleFavorite, showComments, onComments, onAuthor, onSubreddit }) {
  const toast = useToast();
  async function copy() {
    try { await navigator.clipboard.writeText(post.permalink); toast.show('Link copied'); }
    catch { toast.show('Could not copy link', { variant: 'error' }); }
  }
  async function share() {
    if (!navigator.share) return copy();
    try { await navigator.share({ title: post.title, url: post.permalink }); }
    catch (error) { if (error.name !== 'AbortError') toast.show('Could not share link', { variant: 'error' }); }
  }
  const source = post.source === 'reddit' ? 'Reddit' : post.source === 'library' ? 'Coomer' : post.externalVideoProvider || post.source;
  return <>
    <div className="viewer-context">
      {post.source === 'reddit' && onSubreddit ? <button type="button" onClick={() => onSubreddit(post.subreddit)}>r/{post.subreddit}</button> : <span>{source}</span>}
      {post.author && <button type="button" disabled={post.source !== 'reddit'} onClick={() => onAuthor?.(post)}>{post.source === 'reddit' ? 'u/' : ''}{post.author}</button>}
    </div>
    <h2 className="modal-title">{post.title || 'Untitled'}</h2>
    <div className="viewer-metadata"><span>{getTypeBadge(post)}</span>{post.videoDurationSec > 0 && <span>{formatDuration(post.videoDurationSec)}</span>}<span>{formatScore(post.score)} score</span><span>{formatPostDate(post.createdUtc)}</span></div>
    <div className="viewer-actions" aria-label="Post actions">
      {onToggleFavorite && <button type="button" className={isFavorited ? 'active' : ''} aria-pressed={Boolean(isFavorited)} aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'} onClick={() => onToggleFavorite(post)}>{isFavorited ? '♥ Saved' : '♡ Save'}</button>}
      {post.source === 'reddit' && <button type="button" aria-expanded={showComments} onClick={onComments}>Comments {formatScore(post.numComments || 0)}</button>}
      <a href={post.permalink} target="_blank" rel="noopener noreferrer">Open {source || 'original'} ↗</a>
    </div>
    <details className="viewer-more"><summary>Details & actions</summary>
      {post.flair && <p>{post.flair}</p>}
      {post.canPlayFullAudioInApp === false && <p>Sound may be unavailable in this preview. Open the original for full playback.</p>}
      <div className="viewer-actions"><button type="button" onClick={copy}>Copy link</button><button type="button" onClick={share}>Share</button>
        {canDownloadUrl(current?.url) && <a href={current.url} target="_blank" rel="noreferrer" download>Download</a>}
        {post.externalVideoPageUrl && <a href={post.externalVideoPageUrl} target="_blank" rel="noreferrer">Open source</a>}
      </div>
      <p className="viewer-shortcuts">← / → navigate · Space play / pause · M mute · F fullscreen · Home / End first / last · Esc close</p>
    </details>
  </>;
}
