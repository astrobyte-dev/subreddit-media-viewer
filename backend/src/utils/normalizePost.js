import { normalizeVideo } from './redditVideo.js';
import { normalizeExternalVideo } from './redditExternalVideo.js';

const ALLOWED_SORTS = new Set(['hot', 'new', 'top']);

function decodeRedditUrl(value) {
  return typeof value === 'string' ? value.replace(/&amp;/g, '&') : null;
}

function isImageUrl(url) {
  if (!url) return false;
  return /\.(jpg|jpeg|png|webp)$/i.test(url.split('?')[0]);
}

function isGifLikeUrl(url) {
  if (!url) return false;
  return /\.(gif|gifv|mp4)$/i.test(url.split('?')[0]);
}

function getPreviewImage(post) {
  const images = post?.preview?.images;
  if (!Array.isArray(images) || images.length === 0) return null;
  return decodeRedditUrl(images[0]?.source?.url);
}

function getThumbnail(post) {
  const preview = getPreviewImage(post);
  if (preview) return preview;
  const thumb = post?.thumbnail;
  if (thumb && /^https?:\/\//.test(thumb)) return thumb;
  return null;
}

function getSourceHost(url) {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function isRedditHostedHost(hostname) {
  if (!hostname) return false;
  return hostname === 'redd.it' || hostname.endsWith('.redd.it') || hostname === 'reddit.com' || hostname.endsWith('.reddit.com') || hostname === 'redditmedia.com' || hostname.endsWith('.redditmedia.com');
}

function normalizeGallery(post) {
  const galleryItems = post?.gallery_data?.items;
  const mediaMetadata = post?.media_metadata;
  if (!Array.isArray(galleryItems) || !mediaMetadata) return null;

  const items = galleryItems
    .map((item, index) => {
      const mediaId = item?.media_id;
      const metadata = mediaMetadata?.[mediaId];
      if (!metadata || (metadata.status && metadata.status !== 'valid')) return null;
      const sourceUrl = decodeRedditUrl(metadata?.s?.u || metadata?.s?.gif || metadata?.s?.mp4);
      if (!sourceUrl) return null;

      const mime = metadata?.m || '';
      const kind = mime.startsWith('video/') || isGifLikeUrl(sourceUrl) ? 'video' : 'image';
      return {
        id: mediaId || `${post.id}-gallery-${index}`,
        kind,
        url: sourceUrl,
        width: metadata?.s?.x || null,
        height: metadata?.s?.y || null
      };
    })
    .filter(Boolean);

  return items.length ? items : null;
}

function normalizeImage(post) {
  const direct = decodeRedditUrl(post?.url_overridden_by_dest || post?.url);
  if (isImageUrl(direct)) return direct;
  const preview = getPreviewImage(post);
  if (preview && isImageUrl(preview)) return preview;
  return null;
}

export function normalizePost(post) {
  if (!post || post.is_self || post.removed_by_category) return null;

  const destinationUrl = decodeRedditUrl(post?.url_overridden_by_dest || post?.url);
  const sourceHost = getSourceHost(destinationUrl);
  const externalVideo = normalizeExternalVideo(post);

  const base = {
    source: 'reddit',
    id: post.id,
    title: post.title || '',
    permalink: `https://www.reddit.com${post.permalink || ''}`,
    author: post.author || 'unknown',
    subreddit: post.subreddit || '',
    createdUtc: post.created_utc || null,
    score: post.score || 0,
    numComments: post.num_comments || 0,
    flair: post.link_flair_text || null,
    nsfw: Boolean(post.over_18),
    thumbnail: getThumbnail(post),
    mediaUrl: null,
    galleryItems: [],
    videoUrl: null,
    videoHlsUrl: null,
    videoDashUrl: null,
    videoHasAudio: null,
    videoAudioUrls: [],
    videoDurationSec: null,
    videoSourceKind: null,
    videoIsPreviewSource: false,
    canPlayFullAudioInApp: false,
    externalVideoProvider: externalVideo?.externalVideoProvider || null,
    externalVideoId: externalVideo?.externalVideoId || null,
    externalVideoEmbedUrl: externalVideo?.externalVideoEmbedUrl || null,
    externalVideoPageUrl: externalVideo?.externalVideoPageUrl || null,
    externalVideoPosterUrl: externalVideo?.externalVideoPosterUrl || null,
    externalVideoWidth: externalVideo?.externalVideoWidth || null,
    externalVideoHeight: externalVideo?.externalVideoHeight || null,
    sourceHost,
    isRedditHosted: isRedditHostedHost(sourceHost),
    type: null
  };

  const galleryItems = normalizeGallery(post);
  if (galleryItems) {
    const first = galleryItems[0];
    return {
      ...base,
      type: 'gallery',
      mediaUrl: first?.url || null,
      thumbnail: base.thumbnail || first?.url || null,
      galleryItems
    };
  }

  const video = normalizeVideo(post);
  if (video?.videoUrl || video?.videoHlsUrl || video?.videoDashUrl) {
    return {
      ...base,
      type: 'video',
      mediaUrl: video.videoHlsUrl || video.videoDashUrl || video.videoUrl,
      videoUrl: video.videoUrl,
      videoHlsUrl: video.videoHlsUrl,
      videoDashUrl: video.videoDashUrl,
      videoHasAudio: video.videoHasAudio,
      videoAudioUrls: video.videoAudioUrls,
      videoDurationSec: video.videoDurationSec,
      videoSourceKind: video.videoSourceKind,
      videoIsPreviewSource: video.videoIsPreviewSource,
      canPlayFullAudioInApp: video.canPlayFullAudioInApp || Boolean(externalVideo?.externalVideoEmbedUrl)
    };
  }

  if (externalVideo?.externalVideoEmbedUrl) {
    return {
      ...base,
      type: 'video',
      mediaUrl: externalVideo.externalVideoEmbedUrl,
      videoSourceKind: 'embed',
      videoIsPreviewSource: false,
      videoAudioUrls: [],
      canPlayFullAudioInApp: true,
      thumbnail: base.thumbnail || externalVideo.externalVideoPosterUrl || null
    };
  }

  const imageUrl = normalizeImage(post);
  if (imageUrl) {
    return { ...base, type: 'image', mediaUrl: imageUrl };
  }

  const fallbackUrl = decodeRedditUrl(post?.url_overridden_by_dest || post?.url);
  if (isGifLikeUrl(fallbackUrl)) {
    return {
      ...base,
      type: 'video',
      mediaUrl: fallbackUrl,
      videoUrl: fallbackUrl,
      videoSourceKind: 'url',
      videoIsPreviewSource: false,
      videoAudioUrls: [],
      canPlayFullAudioInApp: false
    };
  }

  return null;
}

export function sanitizeSort(sort) {
  return ALLOWED_SORTS.has(sort) ? sort : 'hot';
}

export function sanitizeLimit(limit) {
  const parsed = Number.parseInt(limit, 10);
  if (Number.isNaN(parsed)) return 25;
  return Math.min(100, Math.max(1, parsed));
}
