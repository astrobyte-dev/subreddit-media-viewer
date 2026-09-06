import express from 'express';
import { fetchUserSubmittedListing } from '../services/redditClient.js';
import { normalizePost, sanitizeLimit, sanitizeSort } from '../utils/normalizePost.js';

const router = express.Router();

function parseBoolean(value, fallback = false) {
  if (value === undefined) return fallback;
  return String(value).toLowerCase() === 'true';
}

router.get('/:username', async (req, res, next) => {
  try {
    const username = (req.params.username || '').trim();
    if (!/^[a-z0-9_-]{1,30}$/i.test(username)) {
      return res.status(400).json({ error: 'Username is required' });
    }

    const sort = sanitizeSort(req.query.sort);
    const limit = sanitizeLimit(req.query.limit);
    const includeNsfw = parseBoolean(req.query.includeNsfw, false);
    const after = typeof req.query.after === 'string' ? req.query.after : undefined;

    const rawListing = await fetchUserSubmittedListing({
      username,
      timeRange: req.query.timeRange,
      signal: req.redditSignal,
      sort,
      after,
      limit
    });

    const children = rawListing?.data?.children || [];
    const items = children
      .map((child) => normalizePost(child?.data))
      .filter(Boolean)
      .filter((item) => (includeNsfw ? true : !item.nsfw));

    res.json({
      username,
      sort,
      after: rawListing?.data?.after || null,
      count: items.length,
      items
    });
  } catch (error) {
    next(error);
  }
});

export default router;