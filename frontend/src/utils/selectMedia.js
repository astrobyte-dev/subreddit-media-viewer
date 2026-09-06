import { QUALITY_THRESHOLDS } from '../components/AdvancedSearch';

function compareScore(a, b) { return (b.score || 0) - (a.score || 0); }
function compareComments(a, b) { return (b.numComments || 0) - (a.numComments || 0); }
function compareNewest(a, b) { return (b.createdUtc || 0) - (a.createdUtc || 0); }
function compareOldest(a, b) { return (a.createdUtc || 0) - (b.createdUtc || 0); }

function compareBalanced(a, b) {
  const now = Date.now() / 1000;
  const scoreA = ((a.score || 0) + (a.numComments || 0) * 2) / Math.max(2, (now - (a.createdUtc || now)) / 3600);
  const scoreB = ((b.score || 0) + (b.numComments || 0) * 2) / Math.max(2, (now - (b.createdUtc || now)) / 3600);
  return scoreB - scoreA;
}

function compareVideoLength(a, b, direction) {
  const aLen = a.type === 'video' && Number.isFinite(a.videoDurationSec) ? a.videoDurationSec : null;
  const bLen = b.type === 'video' && Number.isFinite(b.videoDurationSec) ? b.videoDurationSec : null;
  if (aLen !== null && bLen !== null) return direction === 'desc' ? bLen - aLen : aLen - bLen;
  if (aLen !== null) return -1;
  if (bLen !== null) return 1;
  return compareNewest(a, b);
}

function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function dedupeItems(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = item.mediaUrl || item.videoUrl || item.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}


export function filterMedia(items, { mediaFilter, redditFilters, durationMin, durationMax, advanced, hiddenAuthors, isAuthorHidden, hiddenSubredditSet }) {
    let next = items.filter((item) => !hiddenSubredditSet?.has(String(item.subreddit || '').toLowerCase()));
    const selectedType = advanced.mediaType && advanced.mediaType !== 'any' ? advanced.mediaType : mediaFilter;
    const age = { hour: 3600, day: 86400, week: 604800, month: 2592000, year: 31536000 }[advanced.dateRange];
    if (age) next = next.filter((item) => item.createdUtc >= Date.now() / 1000 - age);
    if (selectedType === 'images') next = next.filter((item) => item.type === 'image' || item.type === 'gallery');
    if (selectedType === 'videos') next = next.filter((item) => item.type === 'video');
    if (selectedType === 'audio') next = next.filter((item) => item.type === 'audio');
    if (redditFilters.suppressDuplicates) next = dedupeItems(next);

    // Combined duration filter (drawer + advanced)
    const minDur = advanced.durationMin ?? durationMin;
    const maxDur = advanced.durationMax ?? durationMax;
    if (minDur != null || maxDur != null) {
      next = next.filter((item) => {
        if (item.type !== 'video') return minDur == null && maxDur == null;
        const d = Number(item.videoDurationSec) || 0;
        if (minDur != null && d < minDur) return false;
        if (maxDur != null && d > maxDur) return false;
        return true;
      });
    }

    // Aspect ratio
    if (advanced.aspectRatio && advanced.aspectRatio !== 'any') {
      next = next.filter((item) => {
        const w = Number(item.externalVideoWidth) || 0;
        const h = Number(item.externalVideoHeight) || 0;
        if (!w || !h) return true;
        const ratio = w / h;
        if (advanced.aspectRatio === 'portrait') return ratio < 0.95;
        if (advanced.aspectRatio === 'landscape') return ratio > 1.05;
        if (advanced.aspectRatio === 'square') return ratio >= 0.95 && ratio <= 1.05;
        return true;
      });
    }

    // Quality (video height bucket)
    if (advanced.quality && advanced.quality !== 'any') {
      const bucket = QUALITY_THRESHOLDS[advanced.quality];
      if (bucket) {
        next = next.filter((item) => {
          const h = Number(item.externalVideoHeight) || 0;
          if (!h) return true;
          return h >= bucket.min && h <= bucket.max;
        });
      }
    }

    // Min score
    const adjustedMinScore = Math.max(redditFilters.minScore || 0, advanced.minScore || 0);
    if (adjustedMinScore > 0) {
      next = next.filter((item) => (item.score || 0) >= adjustedMinScore);
    }

    // Has audio
    if (advanced.hasAudio === 'yes') next = next.filter((i) => i.videoHasAudio === true || i.canPlayFullAudioInApp === true);
    if (advanced.hasAudio === 'no') next = next.filter((i) => i.videoHasAudio === false);

    // Client-side text include/exclude (catches what the server didn't)
    if (advanced.include?.length) {
      next = next.filter((item) => {
        const hay = `${item.title || ''} ${item.flair || ''} ${item.author || ''} ${item.subreddit || ''}`.toLowerCase();
        return advanced.include.every((tag) => hay.includes(tag.toLowerCase()));
      });
    }
    if (advanced.exclude?.length) {
      next = next.filter((item) => {
        const hay = `${item.title || ''} ${item.flair || ''} ${item.author || ''} ${item.subreddit || ''}`.toLowerCase();
        return !advanced.exclude.some((tag) => hay.includes(tag.toLowerCase()));
      });
    }

    if (hiddenAuthors.length > 0) {
      next = next.filter((item) => !isAuthorHidden(item.author));
    }
    return next;
}

export function orderMedia(filteredItems, order) {
    const copy = [...filteredItems];
    if (order === 'source') return copy;
    if (order === 'oldest') return copy.sort(compareOldest);
    if (order === 'score') return copy.sort(compareScore);
    if (order === 'comments') return copy.sort(compareComments);
    if (order === 'balanced') return copy.sort(compareBalanced);
    if (order === 'longest') return copy.sort((a, b) => compareVideoLength(a, b, 'desc'));
    if (order === 'shortest') return copy.sort((a, b) => compareVideoLength(a, b, 'asc'));
    if (order === 'random') return shuffle(copy);
    return copy.sort(compareNewest);
}
