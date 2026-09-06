// Share in-flight work, cancelling upstream only when its last caller leaves.
export function shareRedditRequest(pending, key, work, signal) {
  signal?.throwIfAborted();
  let entry = pending.get(key);
  if (!entry || entry.controller.signal.aborted) {
    entry = { controller: new AbortController(), users: 0 };
    pending.set(key, entry);
    entry.promise = Promise.resolve().then(() => work(entry.controller.signal)).finally(() => {
      if (pending.get(key) === entry) pending.delete(key);
    });
  }
  entry.users++;
  return new Promise((resolve, reject) => {
    let finished = false;
    const finish = (callback, value) => {
      if (finished) return;
      finished = true;
      signal?.removeEventListener('abort', abort);
      entry.users--;
      if (!entry.users) entry.controller.abort();
      callback(value);
    };
    const abort = () => finish(reject, signal.reason);
    signal?.addEventListener('abort', abort, { once: true });
    entry.promise.then(value => finish(resolve, value), error => finish(reject, error));
  });
}
