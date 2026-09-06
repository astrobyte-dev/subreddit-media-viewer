import { proxyStream } from '../utils/proxyStream.js';
import express from 'express';
import { fetchRedgifsGif } from '../services/redgifsClient.js';

const router = express.Router();

router.get('/redgifs/:id', async (req, res, next) => {
  try {
    const payload = await fetchRedgifsGif(req.params.id);
    res.json(payload);
  } catch (error) {
    if (error.status === 400) {
      return res.status(400).json({ error: error.message || 'Invalid RedGIFs id' });
    }
    if (error.status === 404) {
      return res.status(404).json({ error: 'RedGIFs item not found' });
    }
    next(error);
  }
});

router.head('/redgifs/:id/stream', async (req, res, next) => {
  try {
    const payload = await fetchRedgifsGif(req.params.id);
    const sourceUrl = payload?.videoUrl || payload?.previewUrl;
    if (!sourceUrl) return res.status(404).end();
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', 'video/mp4');
    res.status(200).end();
  } catch (error) {
    next(error);
  }
});

router.get('/redgifs/:id/stream', async (req, res, next) => {
  try {
    const payload = await fetchRedgifsGif(req.params.id);
    const sourceUrl = payload?.videoUrl || payload?.previewUrl;
    if (!sourceUrl) {
      return res.status(404).json({ error: 'No playable RedGIFs media' });
    }

    await proxyStream(req, res, sourceUrl, {
      'User-Agent': 'Mozilla/5.0 Nightfeed/1.0', Referer: 'https://www.redgifs.com/'
    });
  } catch (error) {
    next(error);
  }
});

export default router;