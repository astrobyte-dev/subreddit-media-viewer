export function redditRequest(req, res, next) {
  const controller = new AbortController();
  req.redditSignal = controller.signal;
  const abort = () => { if (!res.writableFinished) controller.abort(); };
  req.once('aborted', abort);
  res.once('close', abort);
  res.once('finish', () => { req.removeListener('aborted', abort); res.removeListener('close', abort); });
  next();
}
