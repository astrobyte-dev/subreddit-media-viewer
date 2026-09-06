import { proxyStream } from '../utils/proxyStream.js';
import { isCoomerMediaUrl } from '../utils/upstream.js';
import express from 'express';
import { queryMediaCatalog } from '../services/coomerClient.js';

const router = express.Router();

router.get('/search', async (req, res, next) => {
  try {
    const search = String(req.query.q || '').trim();
    const after = req.query.after ? String(req.query.after) : null;
    const type = ['video', 'image', 'audio', 'all'].includes(req.query.type) ? req.query.type : 'all';
    const sort = req.query.sort === 'popular' ? 'popular' : 'newest';
    const limit = Math.max(1, Math.min(60, Number.parseInt(req.query.limit, 10) || 36));

    const data = await queryMediaCatalog({
      search,
      type,
      sort,
      after,
      limit
    });

    res.json({
      items: data.items || [],
      after: data.after || null,
      total: data.total || 0,
      query: data.query
    });
  } catch (error) {
    if (error.status === 429) {
      return res.status(429).json({ error: 'Coomer rate-limited. Please retry shortly.' });
    }
    next(error);
  }
});

router.get('/stream', async (req, res, next) => {
  try {
    const target = String(req.query.url || '');
    if (!isCoomerMediaUrl(target)) {
      return res.status(400).json({ error: 'Invalid coomer media URL' });
    }

    await proxyStream(req, res, target, {
      'User-Agent': 'Mozilla/5.0 Nightfeed/1.0', Referer: 'https://coomer.st/'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
