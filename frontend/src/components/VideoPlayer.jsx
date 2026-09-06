import { createPlayerControls } from '../utils/playerControls';
import { attachPlaybackSource } from '../utils/playbackSource';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

const DIRECT_LOAD_TIMEOUT_MS = 5000;
const EMPTY_COMPANION_AUDIO_URLS = [];

const VideoPlayer = forwardRef(function VideoPlayer(
  {
    mp4Url,
    hlsUrl,
    dashUrl,
    companionAudioUrls = EMPTY_COMPANION_AUDIO_URLS,
    hasAudio = null,
    sourceKind = null,
    posterUrl = '',
    className,
    autoPlay = true,
    loop = true,
    controls = true,
    prebufferOnly = false,
    allowUnmutedAutoplay = false,
    preferredMuted = null,
    onMutedChange,
    onDiagnostics
  },
  ref
) {
  const wrapperRef = useRef(null);
  const videoRef = useRef(null);
  const companionAudioRef = useRef(null);
  const hlsRef = useRef(null);
  const dashPlayerRef = useRef(null);
  const timeoutRef = useRef(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [failure, setFailure] = useState(false);
  const playbackRef = useRef({ preferredMuted, allowUnmutedAutoplay, autoPlay, onMutedChange, onDiagnostics });
  useEffect(() => { playbackRef.current = { preferredMuted, allowUnmutedAutoplay, autoPlay, onMutedChange, onDiagnostics }; });
  const directUrlOnly = Boolean(mp4Url && !hlsUrl && !dashUrl);
  const sanitizedCompanionAudioUrls = useMemo(
    () => (Array.isArray(companionAudioUrls) ? companionAudioUrls.filter(Boolean) : []),
    [companionAudioUrls]
  );
  const shouldUseCompanionAudio = !prebufferOnly && (sourceKind === 'reddit' || hasAudio !== true) && sanitizedCompanionAudioUrls.length > 0;

  useImperativeHandle(ref, () => createPlayerControls({ videoRef, wrapperRef, playbackRef, setReloadNonce }), []);

  useEffect(() => {
    const video = videoRef.current;
    const companionAudio = companionAudioRef.current;
    if (!video) return undefined;

    let cancelled = false;
    let playbackMode = '';
    let loadAttemptActive = false;
    let companionAudioIndex = 0;
    let companionAudioReady = false;
    let syncIntervalId = null;

    function updateDiagnostics(partial) {
      if (cancelled) return;
      if (partial.playbackMode && playbackMode !== partial.playbackMode) {
        playbackMode = partial.playbackMode;
        if (playbackMode === 'mp4') loadCompanionAudioCandidate(0);
        else pauseCompanionAudio();
      }
      if (partial.errored || partial.timedOut) setFailure(true);
      if (partial.loadingState === 'loading' || partial.loadingState === 'ready' || partial.loadingState === 'playing') setFailure(false);
      playbackRef.current.onDiagnostics?.((prev) => ({
        ...(prev || {}),
        sourceKind,
        previewSource: sourceKind === 'preview',
        hasAudio,
        hasHls: Boolean(hlsUrl),
        hasDash: Boolean(dashUrl),
        hasMp4: Boolean(mp4Url),
        hasPoster: Boolean(posterUrl),
        directUrlOnly,
        companionAudioEnabled: shouldUseCompanionAudio,
        ...partial
      }));
    }

    function clearCompanionSync() {
      if (syncIntervalId) {
        window.clearInterval(syncIntervalId);
        syncIntervalId = null;
      }
    }

    function syncCompanionAudio(forceSeek = false) {
      if (!shouldUseCompanionAudio || !companionAudio) return;

      companionAudio.muted = video.muted;
      companionAudio.volume = video.volume;
      companionAudio.playbackRate = video.playbackRate;
      companionAudio.loop = loop && !prebufferOnly;

      if (forceSeek || Math.abs((companionAudio.currentTime || 0) - (video.currentTime || 0)) > 0.3) {
        try {
          companionAudio.currentTime = video.currentTime || 0;
        } catch {
          // Ignore seek sync failures until the audio element becomes seekable.
        }
      }
    }

    function pauseCompanionAudio() {
      if (!shouldUseCompanionAudio || !companionAudio) return;
      companionAudio.pause();
      clearCompanionSync();
    }

    function beginCompanionSyncLoop() {
      if (!shouldUseCompanionAudio || !companionAudio || syncIntervalId) return;
      syncIntervalId = window.setInterval(() => {
        syncCompanionAudio();
      }, 250);
    }

    function tryPlayCompanionAudio(forceSeek = false) {
      if (playbackMode !== 'mp4' || !shouldUseCompanionAudio || !companionAudio || video.paused || video.muted || !companionAudioReady) return;
      syncCompanionAudio(forceSeek);
      const playPromise = companionAudio.play();
      if (playPromise?.catch) {
        playPromise.catch(() => {});
      }
      beginCompanionSyncLoop();
    }

    function loadCompanionAudioCandidate(index = 0) {
      if (!shouldUseCompanionAudio || !companionAudio) return;
      const nextUrl = sanitizedCompanionAudioUrls[index];
      if (!nextUrl) {
        updateDiagnostics({ companionAudioFailed: true });
        return;
      }

      companionAudioIndex = index;
      companionAudioReady = false;
      companionAudio.pause();
      companionAudio.removeAttribute('src');
      companionAudio.src = nextUrl;
      companionAudio.load();
      updateDiagnostics({ companionAudioUrl: nextUrl, companionAudioFailed: false });
    }

    function clearTimeoutGuard() {
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    }

    function startTimeoutGuard() {
      if (!directUrlOnly || !loadAttemptActive) return;
      clearTimeoutGuard();
      timeoutRef.current = window.setTimeout(() => {
        updateDiagnostics({ loadingState: 'timeout', stalledOrTimedOut: true, timedOut: true });
      }, DIRECT_LOAD_TIMEOUT_MS);
    }

    function cleanupPlayers() {
      clearTimeoutGuard();
      clearCompanionSync();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (dashPlayerRef.current) {
        dashPlayerRef.current.reset();
        dashPlayerRef.current = null;
      }
      if (companionAudio) {
        companionAudio.pause();
        companionAudio.removeAttribute('src');
        companionAudio.load();
      }
      video.pause();
      video.removeAttribute('src');
      video.load();
    }

    function markReady() {
      clearTimeoutGuard();
      updateDiagnostics({
        loadingState: 'ready',
        stalledOrTimedOut: false,
        timedOut: false,
        errored: false,
        currentSrc: video.currentSrc
      });
    }

    const events = {
      loadeddata: () => {
        markReady();
        tryPlayCompanionAudio();
      },
      canplay: () => {
        markReady();
        tryPlayCompanionAudio();
      },
      canplaythrough: () => {
        markReady();
        tryPlayCompanionAudio();
      },
      play: () => {
        loadAttemptActive = true;
        updateDiagnostics({ loadingState: directUrlOnly ? 'loading' : 'ready' });
        startTimeoutGuard();
        tryPlayCompanionAudio(true);
      },
      pause: () => {
        pauseCompanionAudio();
      },
      waiting: () => {
        if (directUrlOnly) {
          updateDiagnostics({ loadingState: 'waiting' });
          startTimeoutGuard();
        }
        pauseCompanionAudio();
      },
      stalled: () => {
        if (directUrlOnly) {
          updateDiagnostics({ loadingState: 'stalled', stalledOrTimedOut: true });
          startTimeoutGuard();
        }
        pauseCompanionAudio();
      },
      suspend: () => {
        if (directUrlOnly && loadAttemptActive) {
          updateDiagnostics({ loadingState: 'suspend' });
        }
      },
      seeking: () => {
        syncCompanionAudio(true);
      },
      seeked: () => {
        syncCompanionAudio(true);
        tryPlayCompanionAudio();
      },
      ratechange: () => {
        syncCompanionAudio(true);
      },
      volumechange: () => {
        playbackRef.current.onMutedChange?.(video.muted);
        syncCompanionAudio();
        if (video.muted) {
          pauseCompanionAudio();
          return;
        }
        tryPlayCompanionAudio();
      },
      error: () => {
        clearTimeoutGuard();
        pauseCompanionAudio();
        updateDiagnostics({ loadingState: 'error', stalledOrTimedOut: true, errored: true, currentSrc: video.currentSrc });
      }
    };

    Object.entries(events).forEach(([eventName, handler]) => {
      video.addEventListener(eventName, handler);
    });

    const companionAudioEvents = shouldUseCompanionAudio && companionAudio
      ? {
          canplay: () => {
            companionAudioReady = true;
            syncCompanionAudio(true);
            tryPlayCompanionAudio();
          },
          loadedmetadata: () => {
            companionAudioReady = true;
            syncCompanionAudio(true);
          },
          error: () => {
            const nextIndex = companionAudioIndex + 1;
            if (nextIndex >= sanitizedCompanionAudioUrls.length) {
              updateDiagnostics({ companionAudioFailed: true });
              return;
            }
            loadCompanionAudioCandidate(nextIndex);
          }
        }
      : null;

    if (companionAudioEvents && companionAudio) {
      Object.entries(companionAudioEvents).forEach(([eventName, handler]) => {
        companionAudio.addEventListener(eventName, handler);
      });
    }

    function tryAutoplay() {
      if (cancelled || prebufferOnly || !playbackRef.current.autoPlay) return;
      const prefs = playbackRef.current;
      video.muted = prefs.preferredMuted ?? !prefs.allowUnmutedAutoplay;
      video.play()?.catch(() => {
        if (cancelled || !playbackRef.current.autoPlay || video.muted) return;
        video.muted = true;
        playbackRef.current.onMutedChange?.(true);
        video.play()?.catch(() => {});
      });
    }

    async function attachSource() {
      cleanupPlayers();

      video.loop = loop && !prebufferOnly;
      video.preload = directUrlOnly || prebufferOnly ? 'metadata' : 'auto';
      const shouldStartMuted = playbackRef.current.preferredMuted ?? !playbackRef.current.allowUnmutedAutoplay;
      video.defaultMuted = shouldStartMuted;
      video.muted = shouldStartMuted;
      video.playsInline = true;
      video.autoplay = playbackRef.current.autoPlay && !prebufferOnly;
      video.controls = !prebufferOnly && controls;
      video.poster = posterUrl || '';

      await attachPlaybackSource({ video, mp4Url, hlsUrl, dashUrl, hlsRef, dashPlayerRef,
        isCancelled: () => cancelled, updateDiagnostics, tryAutoplay,
        onLoadAttempt: () => { loadAttemptActive = true; startTimeoutGuard(); } });
    }

    attachSource().catch(() => { if (!cancelled) setFailure(true); });

    return () => {
      cancelled = true;
      clearTimeoutGuard();
      clearCompanionSync();
      Object.entries(events).forEach(([eventName, handler]) => {
        video.removeEventListener(eventName, handler);
      });
      if (companionAudioEvents && companionAudio) {
        Object.entries(companionAudioEvents).forEach(([eventName, handler]) => {
          companionAudio.removeEventListener(eventName, handler);
        });
      }
      cleanupPlayers();
    };
  }, [mp4Url, hlsUrl, dashUrl, sanitizedCompanionAudioUrls, hasAudio, sourceKind, posterUrl, loop, prebufferOnly, controls, reloadNonce, shouldUseCompanionAudio, directUrlOnly]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || prebufferOnly) return;
    if (preferredMuted != null) video.muted = preferredMuted;
    if (autoPlay) video.play()?.catch(() => {
      if (videoRef.current !== video || !playbackRef.current.autoPlay) return;
      video.muted = true;
      playbackRef.current.onMutedChange?.(true);
      video.play()?.catch(() => {});
    });
    else video.pause();
  }, [autoPlay, preferredMuted, prebufferOnly]);

  if (prebufferOnly) {
    return <video ref={videoRef} playsInline preload="metadata" className={className} style={{ display: 'none' }} />;
  }

  return (
    <div ref={wrapperRef} className="video-player-shell">
      <video
        ref={videoRef}
        controls={controls}
        playsInline
        preload="metadata"
        className={className}
        poster={posterUrl || undefined}
        onClick={(event) => {
          if (controls || event.target !== event.currentTarget) return;
          event.preventDefault();
          event.stopPropagation();
          const target = videoRef.current;
          if (!target) return;
          if (target.paused) {
            const playPromise = target.play();
            playPromise?.catch?.(() => {});
          } else {
            target.pause();
          }
        }}
      />
      {failure && <div className="video-recovery" role="alert"><span>This video could not load.</span><button type="button" onClick={() => { setFailure(false); setReloadNonce((value) => value + 1); }}>Retry video</button></div>}
      {shouldUseCompanionAudio ? <audio ref={companionAudioRef} preload="auto" style={{ display: 'none' }} /> : null}
    </div>
  );
});

export default VideoPlayer;
