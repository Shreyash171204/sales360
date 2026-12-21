export default function ReportsLoading() {
  return (
    <div className="stack" aria-live="polite" aria-busy="true">
      <div className="nav-progress" role="progressbar" aria-label="Loading reports">
        <span className="sr-only">Loading reports</span>
      </div>
      <div className="loading-bar">
        <span className="spinner" aria-hidden="true" />
        Loading report data…
      </div>
      <div className="card skeleton" />
      <div className="card skeleton" />
    </div>
  );
}
