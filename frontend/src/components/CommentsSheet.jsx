import { useRef } from 'react';
import { useDialog } from '../hooks/useDialog';
import CommentsPanel from './CommentsPanel';

export default function CommentsSheet({ permalink, onClose }) {
  const ref = useRef(null);
  useDialog(ref, true, onClose);
  return <div className="comments-sheet" onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation(); }} ref={ref} role="dialog" aria-modal="true" aria-label="Comments" tabIndex={-1}>
    <CommentsPanel permalink={permalink} onClose={onClose} />
  </div>;
}
