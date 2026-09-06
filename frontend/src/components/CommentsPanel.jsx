import { useEffect, useState } from 'react';
import { fetchRedditComments } from '../utils/api';
import { formatScore } from '../utils/format';

function renderCommentBody(text) {
  if (!text) return null;

  const parts = text.split(/(https?:\/\/[^\s]+)/g);

  return parts.map((part, index) => {
    if (/^https?:\/\/[^\s]+$/i.test(part)) {
      return (
        <a key={'link-' + index} href={part} target="_blank" rel="noopener noreferrer" className="comment-link">
          {part}
        </a>
      );
    }

    return <span key={'text-' + index}>{part}</span>;
  });
}

function CommentThread({ comment }) {
  return (
    <article className="comment-card">
      <div className="comment-head">
        <strong>u/{comment.author}</strong>
        <span>{formatScore(comment.score)}</span>
      </div>
      <p>{renderCommentBody(comment.body)}</p>
      {comment.replies?.length ? (
        <div className="comment-replies">
          {comment.replies.map((reply) => (
            <article key={reply.id} className="comment-reply">
              <div className="comment-head">
                <strong>u/{reply.author}</strong>
                <span>{formatScore(reply.score)}</span>
              </div>
              <p>{renderCommentBody(reply.body)}</p>
            </article>
          ))}
        </div>
      ) : null}
    </article>
  );
}


export default function CommentsPanel({ permalink, onClose }) {
  const [state, setState] = useState({ loading: true, comments: [], error: '' });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    setState({ loading: true, comments: [], error: '' });
    fetchRedditComments({ permalink, limit: 12, signal: controller.signal }).then((data) => {
      if (current) setState({ loading: false, comments: data.comments || [], error: '' });
    }).catch((error) => {
      if (current) setState({ loading: false, comments: [], error: error.message || 'Unable to load comments.' });
    });
    return () => { current = false; controller.abort(); };
  }, [permalink, retry]);
  return <section className="comments-panel" aria-label="Comments">
    <div className="modal-card-head"><h3>Top comments</h3>{onClose && <button type="button" onClick={onClose}>Close comments</button>}</div>
    {state.loading && <p role="status">Loading comments?</p>}
    {state.error && <div role="alert"><p>{state.error}</p><button type="button" className="state-panel-button" onClick={() => setRetry((value) => value + 1)}>Retry comments</button></div>}
    {!state.loading && !state.error && !state.comments.length && <p>No comments yet.</p>}
    <div className="comments-list">{state.comments.map((comment) => <CommentThread key={comment.id} comment={comment} />)}</div>
  </section>;
}
