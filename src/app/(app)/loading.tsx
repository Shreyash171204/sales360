export default function Loading() {
  return (
    <div className="stack" aria-live="polite" aria-busy="true">
      <div className="nav-progress" role="progressbar" aria-label="Loading">
        <span className="sr-only">Loading</span>
      </div>
      <div className="loading-bar">
        <span className="spinner" aria-hidden="true" />
        Loading…
      </div>
      <div className="card skeleton" />
      <div className="card skeleton" />
    </div>
  );
}
