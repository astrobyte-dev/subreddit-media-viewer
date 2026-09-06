import { useMemo, useState } from 'react';

function buildAutoplayUrl(rawSrc) {
  if (!rawSrc) return rawSrc;
  try {
    const url = new URL(rawSrc, 'https://www.example.com');
    if (/youtube(-nocookie)?\.com$/i.test(url.hostname) || /youtu\.be$/i.test(url.hostname)) {
      url.searchParams.set('autoplay', '1');
      url.searchParams.set('mute', '0');
      url.searchParams.set('playsinline', '1');
      url.searchParams.set('rel', '0');
      url.searchParams.set('modestbranding', '1');
    } else if (/vimeo\.com$/i.test(url.hostname) || /player\.vimeo\.com$/i.test(url.hostname)) {
      url.searchParams.set('autoplay', '1');
      url.searchParams.set('muted', '0');
      url.searchParams.set('dnt', '1');
    } else if (/streamable\.com$/i.test(url.hostname)) {
      url.searchParams.set('autoplay', '1');
      url.searchParams.set('muted', '0');
    } else if (/redgifs\.com$/i.test(url.hostname)) {
      url.searchParams.set('autoplay', '1');
      url.searchParams.set('controls', '1');
      url.searchParams.set('muted', '0');
    }
    return url.toString();
  } catch {
    return rawSrc;
  }
}

export default function IframeEmbed({ src, title, width, height }) {
  const [loaded, setLoaded] = useState(false);
  const finalSrc = useMemo(() => buildAutoplayUrl(src), [src]);

  const w = Number(width) || 16;
  const h = Number(height) || 9;
  const isPortrait = h > w;
  const frameStyle = isPortrait
    ? { height: '100%', width: 'auto', aspectRatio: `${w} / ${h}` }
    : { width: '100%', height: 'auto', aspectRatio: `${w} / ${h}` };

  return (
    <div className="modal-iframe-wrap">
      <div className="modal-iframe-frame" style={frameStyle}>
        {!loaded && (
          <div className="modal-iframe-loading" aria-hidden="true">
            <span className="spinner" />
          </div>
        )}
        <iframe
          src={finalSrc}
          title={title || 'External video'}
          className="modal-iframe"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="eager"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
        />
      </div>
    </div>
  );
}
