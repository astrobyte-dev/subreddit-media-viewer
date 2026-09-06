import { useState } from 'react';
import VideoPlayer from './VideoPlayer';
import IframeEmbed from './IframeEmbed';
import { getRedgifsStreamUrl } from '../utils/api';

const EMPTY_AUDIO = [];
export default function ViewerMedia({ current, post, playerRef, muted, onMutedChange }) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [diagnostics, setDiagnostics] = useState({});
  const redgifs = current?.kind === 'embed' && current.provider === 'RedGIFs' && current.id;
  if (!current) return <div className="viewer-failure"><p>This format cannot be played here.</p><a href={post.permalink} target="_blank" rel="noreferrer">Open original</a></div>;
  if (redgifs && (diagnostics.errored || diagnostics.timedOut)) return <IframeEmbed src={current.url} title={post.title} width={current.width} height={current.height} />;
  if (current.kind === 'video' || redgifs) return <VideoPlayer ref={playerRef}
    mp4Url={redgifs ? getRedgifsStreamUrl(current.id) : current.url}
    hlsUrl={current.hlsUrl} dashUrl={current.dashUrl}
    companionAudioUrls={current.audioUrls || post.videoAudioUrls || EMPTY_AUDIO}
    hasAudio={redgifs ? true : current.hasAudio ?? post.videoHasAudio}
    sourceKind={redgifs ? 'redgifs' : current.sourceKind || post.videoSourceKind}
    posterUrl={current.posterUrl || post.thumbnail || ''} className="modal-video"
    preferredMuted={muted} onMutedChange={onMutedChange} onDiagnostics={redgifs ? setDiagnostics : undefined} allowUnmutedAutoplay />;
  if (current.kind === 'embed') return <IframeEmbed src={current.url} title={post.title} width={current.width} height={current.height} />;
  if (current.kind === 'audio') return <div className="modal-audio-wrap">
    {current.posterUrl && <img src={current.posterUrl} alt="" className="modal-image" />}
    <audio controls preload="metadata" src={current.url} onError={() => setFailed(true)} />
    {failed && <p role="alert">Audio is unavailable. Try opening the original.</p>}
  </div>;
  if (failed) return <div className="viewer-failure" role="alert"><p>This image could not load.</p>
    <button type="button" onClick={() => { setFailed(false); setRetry((value) => value + 1); }}>Retry image</button>
    <a href={post.permalink} target="_blank" rel="noreferrer">Open original</a></div>;
  return <img key={retry} src={current.url} alt={post.title || 'Media'} className="modal-image" onError={() => setFailed(true)} referrerPolicy="no-referrer" />;
}
