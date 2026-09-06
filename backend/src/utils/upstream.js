export function fetchUpstream(url, options = {}) {
  return fetch(url, { ...options, redirect: 'error', signal: options.signal || AbortSignal.timeout(15000) });
}

export function redditCommentPath(permalink) {
  const url = new URL(permalink, 'https://www.reddit.com');
  if (!['reddit.com', 'www.reddit.com', 'old.reddit.com'].includes(url.hostname)
      || url.protocol !== 'https:' || url.username || url.password || url.port
      || !/^\/r\/[a-z0-9_]+\/comments\/[a-z0-9]+(?:\/|$)/i.test(url.pathname)) {
    throw Object.assign(new Error('Invalid Reddit comment link'), { status: 400 });
  }
  return url.pathname;
}

export function isCoomerMediaUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && /^(?:[a-z0-9-]+\.)*coomer\.(su|st|party)$/i.test(url.hostname);
  } catch { return false; }
}
