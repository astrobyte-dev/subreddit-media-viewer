export default function SourceToggle({ value, onChange }) {
  return <select className="topbar-sort-select source-select" aria-label="Content source" value={value} onChange={(event) => onChange(event.target.value)}>
    <option value="reddit">Reddit</option>
    <option value="eporner">Eporner</option>
    <option value="coomer">Coomer</option>
    <option value="youtube">YouTube</option>
  </select>;
}
