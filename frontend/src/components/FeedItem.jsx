import VideoPlayer from './VideoPlayer';
import { getModalItems } from '../utils/media';
import { getRedgifsStreamUrl } from '../utils/api';

function FeedItem({ item, isActive = false, playerRef, muted = true, onMutedChange }) {
  const modalItems = getModalItems(item);
  const first = modalItems[0];
  if (!first) return null;

  if (first.kind === 'video') {
    return (
      <div className="feed-item">
        <VideoPlayer
          ref={playerRef}
          preferredMuted={muted}
          onMutedChange={onMutedChange}
          mp4Url={first.url}
          hlsUrl={first.hlsUrl}
          dashUrl={first.dashUrl}
          hasAudio={first.hasAudio}
          companionAudioUrls={first.audioUrls}
          sourceKind={first.sourceKind}
          posterUrl={item?.thumbnail || ''}
          className="feed-item__video"
          controls={false}
          autoPlay={isActive}
        />
      </div>
    );
  }

  if (first.kind === 'embed' && first.provider === 'RedGIFs' && first.id) {
    return (
      <div className="feed-item">
        <VideoPlayer
          ref={playerRef}
          preferredMuted={muted}
          onMutedChange={onMutedChange}
          mp4Url={getRedgifsStreamUrl(first.id)}
          posterUrl={first.posterUrl || item?.thumbnail || ''}
          className="feed-item__video"
          controls={false}
          autoPlay={isActive}
        />
      </div>
    );
  }

  if (first.kind === 'image') {
    return (
      <div className="feed-item">
        <img src={first.url} alt="" className="feed-item__media" />
      </div>
    );
  }

  if (first.kind === 'audio' || first.kind === 'embed') {
    return null;
  }

  if (first.url) {
    return (
      <div className="feed-item">
        <img src={first.url} alt="" className="feed-item__media" />
      </div>
    );
  }

  return null;
}

export default FeedItem;
