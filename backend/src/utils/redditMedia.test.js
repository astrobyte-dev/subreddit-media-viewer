import { it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePost } from './normalizePost.js';

const post = { id: 'abc', title: 'Fixture', author: 'author', subreddit: 'pics', permalink: '/r/pics/comments/abc/fixture/', score: 42, link_flair_text: 'Photo', over_18: true };

it('preserves images, attribution, scores, flair, previews and NSFW markers', () => {
  const item = normalizePost({ ...post, url: 'https://i.redd.it/fixture.jpg', preview: { images: [{ source: { url: 'https://preview.redd.it/fixture.jpg?a=1&amp;b=2' } }] } });
  assert.equal(item.type, 'image');
  assert.equal(item.mediaUrl, 'https://i.redd.it/fixture.jpg');
  assert.equal(item.thumbnail, 'https://preview.redd.it/fixture.jpg?a=1&b=2');
  assert.equal(item.permalink, 'https://www.reddit.com/r/pics/comments/abc/fixture/');
  assert.equal(item.flair, 'Photo');
  assert.equal(item.author, 'author');
  assert.equal(item.score, 42);
  assert.equal(item.nsfw, true);
});

it('preserves ordered galleries and skips missing or invalid media', () => {
  const item = normalizePost({ ...post, gallery_data: { items: [{ media_id: 'second' }, { media_id: 'missing' }, { media_id: 'invalid' }, { media_id: 'first' }] }, media_metadata: {
    first: { status: 'valid', m: 'image/jpeg', s: { u: 'https://i.redd.it/first.jpg' } },
    second: { status: 'valid', m: 'image/jpeg', s: { u: 'https://i.redd.it/second.jpg' } },
    invalid: { status: 'failed', m: 'image/jpeg', s: { u: 'https://i.redd.it/invalid.jpg' } }
  } });
  assert.equal(item.type, 'gallery');
  assert.deepEqual(item.galleryItems.map(i => i.id), ['second', 'first']);
});

it('preserves MP4/DASH/HLS and supplies companion audio for Reddit video with audio', () => {
  const item = normalizePost({ ...post, url: 'https://v.redd.it/fixture', secure_media: { reddit_video: {
    fallback_url: 'https://v.redd.it/fixture/DASH_720.mp4?source=fallback',
    hls_url: 'https://v.redd.it/fixture/HLSPlaylist.m3u8', dash_url: 'https://v.redd.it/fixture/DASHPlaylist.mpd', has_audio: true, duration: 12
  } } });
  assert.equal(item.videoHasAudio, true);
  assert.equal(item.videoDurationSec, 12);
  assert.match(item.videoDashUrl, /DASHPlaylist/);
  assert.match(item.videoHlsUrl, /HLSPlaylist/);
  assert.match(item.videoAudioUrls[0], /DASH_AUDIO_128.mp4/);
});

it('retains RedGIFs links even without oEmbed, and external preview images', () => {
  const redgifs = normalizePost({ ...post, url: 'https://www.redgifs.com/watch/ExampleId' });
  assert.equal(redgifs.externalVideoProvider, 'RedGIFs');
  assert.equal(redgifs.externalVideoId, 'exampleid');
  const link = normalizePost({ ...post, url: 'https://example.org/article', preview: { images: [{ source: { url: 'https://preview.redd.it/image.jpg' } }] } });
  assert.equal(link.type, 'image');
  assert.equal(link.sourceHost, 'example.org');
  assert.equal(normalizePost({ ...post, url: 'https://example.org/no-media' }), null);
});

it('does not revive removed media and treats exact Reddit domains as hosted', () => {
  assert.equal(normalizePost({ ...post, removed_by_category: 'deleted', url: 'https://i.redd.it/old.jpg' }), null);
  assert.equal(normalizePost({ ...post, url: 'https://evilreddit.com/image.jpg' }).isRedditHosted, false);
});
