const decodeRedditUrl = value => typeof value === 'string' ? value.replace(/&amp;/g, '&') : null;

function parseHasAudio(value) {
  if (value === true) return true;
  if (value === false) return false;
  return null;
}

function extractRedditVideoBase(url) {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'v.redd.it') return null;

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return null;
    return `${parsed.origin}/${segments[0]}`;
  } catch {
    return null;
  }
}

function appendSearchParams(url, sourceUrl) {
  if (!url || !sourceUrl) return url;

  try {
    const source = new URL(sourceUrl);
    const target = new URL(url);
    source.searchParams.forEach((value, key) => {
      if (!target.searchParams.has(key)) {
        target.searchParams.set(key, value);
      }
    });
    return target.toString();
  } catch {
    return url;
  }
}

function buildRedditAudioCandidates(video) {
  const fallbackUrl = decodeRedditUrl(video?.fallback_url);
  const hlsUrl = decodeRedditUrl(video?.hls_url);
  const dashUrl = decodeRedditUrl(video?.dash_url);
  const baseUrl = extractRedditVideoBase(fallbackUrl) || extractRedditVideoBase(hlsUrl) || extractRedditVideoBase(dashUrl);

  if (!baseUrl) return [];

  const candidateNames = ['DASH_AUDIO_128.mp4', 'DASH_AUDIO_64.mp4', 'DASH_AUDIO.mp4'];
  return candidateNames.map((name) => appendSearchParams(`${baseUrl}/${name}`, fallbackUrl || dashUrl || hlsUrl));
}

function getPlayableRedditVideo(post) {
  const crossposts = Array.isArray(post?.crosspost_parent_list) ? post.crosspost_parent_list : [];

  if (post?.secure_media?.reddit_video) {
    return {
      sourceKind: 'reddit',
      usedSecureMedia: true,
      usedMedia: false,
      usedCrosspostMedia: false,
      skippedBecausePreviewOnly: false,
      video: post.secure_media.reddit_video
    };
  }

  if (post?.media?.reddit_video) {
    return {
      sourceKind: 'reddit',
      usedSecureMedia: false,
      usedMedia: true,
      usedCrosspostMedia: false,
      skippedBecausePreviewOnly: false,
      video: post.media.reddit_video
    };
  }

  for (const crosspost of crossposts) {
    if (crosspost?.secure_media?.reddit_video) {
      return {
        sourceKind: 'reddit',
        usedSecureMedia: false,
        usedMedia: false,
        usedCrosspostMedia: true,
        skippedBecausePreviewOnly: false,
        video: crosspost.secure_media.reddit_video
      };
    }

    if (crosspost?.media?.reddit_video) {
      return {
        sourceKind: 'reddit',
        usedSecureMedia: false,
        usedMedia: false,
        usedCrosspostMedia: true,
        skippedBecausePreviewOnly: false,
        video: crosspost.media.reddit_video
      };
    }
  }

  if (post?.preview?.reddit_video_preview) {
    return {
      sourceKind: 'preview',
      usedSecureMedia: false,
      usedMedia: false,
      usedCrosspostMedia: false,
      skippedBecausePreviewOnly: false,
      video: post.preview.reddit_video_preview
    };
  }

  return {
    sourceKind: null,
    usedSecureMedia: false,
    usedMedia: false,
    usedCrosspostMedia: false,
    skippedBecausePreviewOnly: false,
    video: null
  };
}

export function normalizeVideo(post) {
  const sourceInfo = getPlayableRedditVideo(post);
  if (!sourceInfo.video) return null;

  const reportedHasAudio = parseHasAudio(sourceInfo.video?.has_audio);
  const audioCandidates = reportedHasAudio === false ? [] : buildRedditAudioCandidates(sourceInfo.video);

  const normalizedVideo = {
    videoUrl: decodeRedditUrl(sourceInfo.video?.fallback_url) || null,
    videoHlsUrl: decodeRedditUrl(sourceInfo.video?.hls_url) || null,
    videoDashUrl: decodeRedditUrl(sourceInfo.video?.dash_url) || null,
    videoHasAudio: reportedHasAudio,
    videoAudioUrls: audioCandidates,
    videoDurationSec: Number.isFinite(sourceInfo.video?.duration) ? Number(sourceInfo.video.duration) : null,
    videoSourceKind: sourceInfo.sourceKind === 'preview' ? 'preview' : 'reddit',
    videoIsPreviewSource: sourceInfo.sourceKind === 'preview',
    canPlayFullAudioInApp: reportedHasAudio === true || audioCandidates.length > 0
  };

  if (!normalizedVideo.videoUrl && !normalizedVideo.videoHlsUrl && !normalizedVideo.videoDashUrl) {
    return null;
  }

  return normalizedVideo;
}
