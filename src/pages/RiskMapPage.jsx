import { useMemo, useState } from "react";
import RiskMap from "../components/RiskMap";
import { formatDateTime, getRiskBadgeClass } from "../utils/formatters";

const RISK_FILTERS = [
  "ALL",
  "Low Risk",
  "Medium Risk",
  "High Risk",
  "NO_PREDICTION",
];

function RiskMapPage({ stations = [], loading }) {
  const [riskFilter, setRiskFilter] = useState("ALL");

  const filteredStations = useMemo(() => {
    if (riskFilter === "ALL") return stations;
    if (riskFilter === "NO_PREDICTION") {
      return stations.filter((s) => !s.latest_risk_level);
    }
    return stations.filter((s) => s.latest_risk_level === riskFilter);
  }, [stations, riskFilter]);

  return (
    <div className="page-stack">
      <div className="panel map-filter-bar">
        <div>
          <h2>Geographical Risk View (North-East India)</h2>
          <span className="panel-subtitle">
            Click any station marker to inspect coordinates, latest telemetry,
            and ML risk status
          </span>
        </div>

        <div className="pill-group">
          {RISK_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              className={`filter-pill ${riskFilter === filter ? "active" : ""}`}
              onClick={() => setRiskFilter(filter)}
            >
              {filter === "ALL"
                ? "All Stations"
                : filter === "NO_PREDICTION"
                  ? "No Prediction"
                  : filter}
            </button>
          ))}
        </div>
      </div>

      <div className="map-page-grid">
        <RiskMap stations={filteredStations} loading={loading} fullHeight />

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Station Status ({filteredStations.length})</h2>
              <span className="panel-subtitle">PostgreSQL coordinates</span>
            </div>
          </div>

          {filteredStations.length === 0 ? (
            <div className="state-box">No stations match this filter.</div>
          ) : (
            <div className="compact-list">
              {filteredStations.map((s) => (
                <div key={s.id} className="compact-list-item">
                  <div>
                    <strong>
                      {s.name} ({s.district})
                    </strong>
                    <span className="muted-meta">
                      {s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}
                    </span>
                    <span className="muted-meta">
                      Last reading: {formatDateTime(s.latest_reading_at)}
                    </span>
                  </div>
                  <span
                    className={`risk-badge ${getRiskBadgeClass(
                      s.latest_risk_level
                    )}`}
                  >
                    {s.latest_risk_level || "Unavailable"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default RiskMapPage;
