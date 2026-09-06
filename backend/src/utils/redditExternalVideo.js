const decodeRedditUrl = value => typeof value === 'string' ? value.replace(/&amp;/g, '&') : null;

function getPostVariants(post) {
  const crossposts = Array.isArray(post?.crosspost_parent_list) ? post.crosspost_parent_list : [];
  return [post, ...crossposts].filter(Boolean);
}

function extractEmbedSrc(html) {
  if (typeof html !== 'string' || !html) return null;

  const match = html.match(/<iframe[^>]+src="([^"]+)"/i);
  return decodeRedditUrl(match?.[1] || null);
}

function extractRedgifsId(url) {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    if (!/(^|\.)redgifs\.com$/i.test(parsed.hostname)) return null;
    const segments = parsed.pathname.split('/').filter(Boolean);
    const markerIndex = segments.findIndex((segment) => segment === 'watch' || segment === 'ifr');
    if (markerIndex === -1 || !segments[markerIndex + 1]) return null;
    return segments[markerIndex + 1].toLowerCase();
  } catch {
    return null;
  }
}

export function normalizeExternalVideo(post) {
  for (const candidate of getPostVariants(post)) {
    const media = candidate?.secure_media || candidate?.media;
    const oembed = media?.oembed;
    const embedUrl = extractEmbedSrc(oembed?.html);
    const providerName = String(oembed?.provider_name || media?.type || '').trim();
    const providerUrl = decodeRedditUrl(oembed?.provider_url || null);

    if (!embedUrl || !providerName) continue;

    return {
      externalVideoId: extractRedgifsId(embedUrl) || extractRedgifsId(decodeRedditUrl(candidate?.url_overridden_by_dest || candidate?.url) || providerUrl),
      externalVideoProvider: providerName,
      externalVideoEmbedUrl: embedUrl,
      externalVideoPageUrl: decodeRedditUrl(candidate?.url_overridden_by_dest || candidate?.url) || providerUrl,
      externalVideoPosterUrl: decodeRedditUrl(oembed?.thumbnail_url || null),
      externalVideoWidth: Number.isFinite(oembed?.width) ? Number(oembed.width) : null,
      externalVideoHeight: Number.isFinite(oembed?.height) ? Number(oembed.height) : null
    };
  }

  for (const candidate of getPostVariants(post)) {
    const url = decodeRedditUrl(candidate.url_overridden_by_dest || candidate.url);
    const id = extractRedgifsId(url);
    if (id) return { externalVideoId: id, externalVideoProvider: 'RedGIFs',
      externalVideoEmbedUrl: `https://www.redgifs.com/ifr/${id}`, externalVideoPageUrl: url };
  }
  return null;
}
