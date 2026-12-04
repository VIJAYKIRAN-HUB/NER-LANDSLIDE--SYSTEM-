import { RefreshCw } from "lucide-react";

function Header({ health, loading, onRefresh }) {
  const isHealthy = health?.reachable && health?.status === "healthy";
  const isDegraded = health?.reachable && health?.status !== "healthy";

  let statusLabel = "Checking API...";
  let statusClass = "status-checking";

  if (health) {
    if (isHealthy) {
      statusLabel = "FastAPI & PostgreSQL Connected";
      statusClass = "status-online";
    } else if (isDegraded) {
      statusLabel = "API Online • PostgreSQL Unavailable";
      statusClass = "status-degraded";
    } else {
      statusLabel = "FastAPI Backend Offline";
      statusClass = "status-offline";
    }
  }

  return (
    <header className="header">
      <div>
        <h1>AI-Based Landslide Risk Monitoring</h1>
        <p>
          Decision-support &amp; sensor monitoring prototype for North-East
          Region (NER)
        </p>
      </div>

      <div className="header-actions">
        <div className={`header-status ${statusClass}`}>
          <span className="status-dot"></span>
          <span>{statusLabel}</span>
        </div>

        <button
          type="button"
          className="refresh-btn"
          onClick={onRefresh}
          disabled={loading}
          title="Reload latest data from PostgreSQL"
        >
          <RefreshCw size={15} className={loading ? "spin" : ""} />
          <span>{loading ? "Syncing..." : "Refresh"}</span>
        </button>
      </div>
    </header>
  );
}

export default Header;
