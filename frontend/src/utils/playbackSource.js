import { loadHls } from './videoLoaders';

export async function attachPlaybackSource({ video, mp4Url, hlsUrl, dashUrl, hlsRef, dashPlayerRef, isCancelled, updateDiagnostics, onLoadAttempt, tryAutoplay }) {
    async function attachMp4Fallback() {
      if (isCancelled()) return;
      if (!mp4Url) { updateDiagnostics({ errored: true }); return; }

      video.src = mp4Url;
      video.load();

      updateDiagnostics({
        playbackMode: 'mp4',
        audioTracksDetected: 0,
        currentSrc: mp4Url,
        loadingState: 'loading',
        autoplayAttempted: true,
        awaitingUserAction: false
      });
      onLoadAttempt();
      tryAutoplay();
    }

    async function attachDash() {
      if (!dashUrl) {
        await attachMp4Fallback();
        return;
      }

      try {
        const dashjs = await import('dashjs');
        if (isCancelled()) return;

        const playerFactory = dashjs.MediaPlayer || dashjs.default?.MediaPlayer;
        const player = playerFactory?.().create();
        if (player) {
          dashPlayerRef.current = player;
          updateDiagnostics({ playbackMode: 'dash', autoplayAttempted: true, loadingState: 'loading' });
          player.initialize(video, dashUrl, false);
          tryAutoplay();
          player.setMute(video.muted);
          player.on?.(dashjs.MediaPlayer.events.STREAM_INITIALIZED, () => {
            const audioTracks = player.getTracksFor?.('audio') || [];
            updateDiagnostics({ playbackMode: 'dash', audioTracksDetected: audioTracks.length, currentSrc: video.currentSrc || dashUrl });
          });
          return;
        }
      } catch {
      }

      await attachMp4Fallback();
    }

      if (hlsUrl) {
        if (video.canPlayType('application/vnd.apple.mpegurl')) {

          updateDiagnostics({ playbackMode: 'hls-native', audioTracksDetected: video.audioTracks?.length || 0, currentSrc: hlsUrl, autoplayAttempted: true, loadingState: 'loading' });
          video.src = hlsUrl;
          video.load();
          onLoadAttempt();
          tryAutoplay();
          return;
        }

        const Hls = await loadHls();
        if (isCancelled()) return;
        if (Hls && Hls.isSupported()) {

          updateDiagnostics({ playbackMode: 'hls', audioTracksDetected: 0, autoplayAttempted: true, loadingState: 'loading' });
          const hls = new Hls();
          hlsRef.current = hls;
          hls.loadSource(hlsUrl);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            const audioTracks = hls.audioTracks || [];
            updateDiagnostics({ playbackMode: 'hls', audioTracksDetected: audioTracks.length, currentSrc: video.currentSrc || hlsUrl });
            if (!isCancelled()) {
              onLoadAttempt();
              tryAutoplay();
            }
          });
          hls.on(Hls.Events.ERROR, async (_event, data) => {
            if (!data?.fatal || isCancelled()) return;
            hls.destroy();
            hlsRef.current = null;
            attachDash().catch(() => updateDiagnostics({ errored: true }));
          });
          return;
        }
      }

      await attachDash();
}
