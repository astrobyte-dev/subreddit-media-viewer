import SubredditPillRow from './SubredditPillRow';
import CategoryPillRow from './CategoryPillRow';
import RelatedSubsRow from './RelatedSubsRow';

export default function BrowseContext({ source, subreddit, authorView, activeCategory, hiddenSubreddits, onPickSubreddit, onPickCategory, onToggleSave, isSaved, hiddenSet }) {
  return (
    <section className="browse-context" aria-label="Current feed">
      <div className="browse-heading">
        <div><span className="browse-eyebrow">{source === 'reddit' ? 'Your corner of Reddit' : 'Explore'}</span>
          <h1>{authorView ? `u/${authorView.username}` : source === 'reddit' ? (activeCategory || `r/${subreddit}`) : { coomer: 'Coomer', youtube: 'YouTube', eporner: 'Eporner' }[source]}</h1>
        </div>
        {source === 'reddit' && !authorView && !subreddit.includes('+') && <button type="button" className="context-save" aria-pressed={isSaved(subreddit)} onClick={() => onToggleSave({ name: subreddit })}>{isSaved(subreddit) ? 'Saved' : 'Save subreddit'}</button>}
      </div>
      {source === 'reddit' && <details className="discovery-details">
        <summary>Explore communities <span>Categories & related</span></summary>
        <div className="beeg-rows">
          <SubredditPillRow activeSubreddit={subreddit} onSelectSubreddit={onPickSubreddit} hiddenSubreddits={hiddenSubreddits} />
          <CategoryPillRow activeCategory={activeCategory} onSelectCategory={onPickCategory} />
          {!authorView && <RelatedSubsRow subreddit={subreddit} onPickSubreddit={onPickSubreddit} onToggleSave={onToggleSave} isSaved={isSaved} hiddenSet={hiddenSet} />}
        </div>
      </details>}
    </section>
  );
}
