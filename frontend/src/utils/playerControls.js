export function createPlayerControls({ videoRef, wrapperRef, playbackRef, setReloadNonce }) {
  return {
    play() {
      return videoRef.current?.play?.();
    },
    pause() {
      videoRef.current?.pause?.();
    },
    togglePlay() {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) {
        const playPromise = video.play?.();
        playPromise?.catch?.(() => {});
      } else {
        video.pause?.();
      }
    },
    toggleMute() {
      const video = videoRef.current;
      if (!video) return;
      video.muted = !video.muted;
      playbackRef.current.onMutedChange?.(video.muted);
    },
    toggleFullscreen() {
      const fullscreenElement = document.fullscreenElement;
      if (fullscreenElement) {
        document.exitFullscreen?.()?.catch(() => {});
        return;
      }

      const target = wrapperRef.current || videoRef.current;
      target?.requestFullscreen?.()?.catch(() => {});
    },
    retry() {
      setReloadNonce((value) => value + 1);
    },
    getVideoElement() {
      return videoRef.current;
    }
  };
}
