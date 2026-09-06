import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import subredditRouter from './routes/subreddit.js';
import nsfwRouter from './routes/nsfw.js';
import userRouter from './routes/user.js';
import redditRouter from './routes/reddit.js';
import mediaRouter from './routes/media.js';
import externalRouter from './routes/external.js';
import epornerRouter from './routes/eporner.js';
import youtubeRouter from './routes/youtube.js';
import coomerRouter from './routes/coomer.js';
import { redditRequest } from './services/redditRequest.js';
import { sendRedditError } from './services/redditErrors.js';

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan(':method :status :response-time ms'));
app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'nightfeed-api' });
});

app.use('/api/subreddit', redditRequest, subredditRouter);
app.use('/api/user', redditRequest, userRouter);
app.use('/api/nsfw', redditRequest, nsfwRouter);
app.use('/api/reddit', redditRequest, redditRouter);
app.use('/api/media', mediaRouter);
app.use('/api/external', externalRouter);
app.use('/api/eporner', epornerRouter);
app.use('/api/youtube', youtubeRouter);
app.use('/api/coomer', coomerRouter);

app.use((err, _req, res, _next) => {
  if (res.headersSent) return _next(err);
  if (res.destroyed) return;
  if (sendRedditError(err, res)) return;
  const status = err.name === 'TimeoutError' ? 504 : [400, 403, 404, 429].includes(err.status) ? err.status : 502;
  const messages = { 400: 'Invalid request. Check the name or link.', 403: 'The source is denying access. It may be private or temporarily unavailable.', 404: 'This content is unavailable.', 429: 'The source is rate limiting requests. Please wait a little and retry.', 504: 'The source took too long to respond. Please retry.' };
  res.status(status).json({ error: messages[status] || 'Unable to reach the source. Please retry shortly.' });
});

export default app;
