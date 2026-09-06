import { useRef, useState } from 'react';
import { useDialog } from '../hooks/useDialog';
import LibraryFilters from './LibraryFilters';
import LibraryCollections from './LibraryCollections';
import LibraryPreferences from './LibraryPreferences';
import LibraryDirectory from './LibraryDirectory';

const SECTIONS = { favorites: 'Favorites', subs: 'Communities', recent: 'Recent', saved: 'Searches', filters: 'Filters', directory: 'Discover', blocked: 'Blocklist', settings: 'Preferences' };

export default function Drawer(props) {
  const { isOpen, onClose, initialSection = 'favorites', canGoBack, canGoForward, onGoBack, onGoForward } = props;
  const [activeSection, setActiveSection] = useState(initialSection);
  const ref = useRef(null);
  useDialog(ref, isOpen, onClose);
  if (!isOpen) return null;
  return <>
    <div className="drawer-overlay" onClick={onClose} />
    <aside ref={ref} className="drawer open" role="dialog" aria-modal="true" aria-label="Library" tabIndex={-1}>
      <div className="drawer-header"><span className="drawer-title">Library</span><button type="button" className="drawer-close" onClick={onClose} aria-label="Close menu">Close</button></div>
      <div className="drawer-section"><div className="drawer-history-row">
        <button type="button" disabled={!canGoBack} onClick={onGoBack} className="drawer-nav-btn">Back</button>
        <button type="button" disabled={!canGoForward} onClick={onGoForward} className="drawer-nav-btn">Forward</button>
      </div></div>
      <div className="drawer-tabs" aria-label="Library sections">
        {Object.entries(SECTIONS).map(([value, label]) => <button key={value} type="button" aria-pressed={activeSection === value} className={`drawer-tab ${activeSection === value ? 'active' : ''}`} onClick={() => setActiveSection(value)}>{label}</button>)}
      </div>
      <div className="drawer-body">
        {activeSection === 'filters' && <LibraryFilters {...props} activeSection={activeSection} />}
        {['favorites', 'subs', 'saved', 'recent'].includes(activeSection) && <LibraryCollections {...props} activeSection={activeSection} />}
        {['blocked', 'settings'].includes(activeSection) && <LibraryPreferences {...props} activeSection={activeSection} />}
        {activeSection === 'directory' && <LibraryDirectory {...props} activeSection={activeSection} />}
      </div>
    </aside>
  </>;
}
