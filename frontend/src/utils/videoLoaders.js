// Media engine loaders, dynamically imported so the libraries stay out of
// the main bundle (hls.js alone is ~400 KB minified). Mirrors the dashjs
// dynamic import that already lives in VideoPlayer's DASH path.
export async function loadHls() {
  try {
    const mod = await import('hls.js');
    return mod.default || mod;
  } catch {
    return null;
  }
}
