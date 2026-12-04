import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { fetchPredictions } from "../services/api";
import {
  formatDateTime,
  formatProbability,
  getRiskBadgeClass,
} from "../utils/formatters";

const PAGE_SIZE = 10;

function PredictionHistoryPage({ stations = [] }) {
  const [search, setSearch] = useState("");
  const [stationId, setStationId] = useState("");
  const [riskLevel, setRiskLevel] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(0);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadHistory() {
      try {
        const res = await fetchPredictions({
          stationId: stationId || undefined,
          riskLevel: riskLevel || undefined,
          search: search.trim() || undefined,
          startDate: startDate ? `${startDate}T00:00:00` : undefined,
          endDate: endDate ? `${endDate}T23:59:59` : undefined,
          limit: PAGE_SIZE,
          offset: page * PAGE_SIZE,
        });
        if (cancelled) return;
        setItems(res.items || []);
        setTotal(res.total || 0);
        setError("");
      } catch (err) {
        if (cancelled) return;
        setError(err.message || "Failed to load prediction history.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [search, stationId, riskLevel, startDate, endDate, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const updateFilter = (setter) => (e) => {
    setLoading(true);
    setPage(0);
    setter(e.target.value);
  };

  return (
    <div className="page-stack">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Prediction History</h2>
            <span className="panel-subtitle">
              All saved ML landslide risk evaluations ({total} total records)
            </span>
          </div>
        </div>

        <div className="filter-grid">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search station, district, model..."
              value={search}
              onChange={updateFilter(setSearch)}
            />
          </div>

          <select
            value={stationId}
            onChange={updateFilter(setStationId)}
            aria-label="Filter predictions by station"
          >
            <option value="">All Stations</option>
            {stations.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.name} ({s.district})
              </option>
            ))}
          </select>

          <select
            value={riskLevel}
            onChange={updateFilter(setRiskLevel)}
            aria-label="Filter predictions by risk level"
          >
            <option value="">All Risk Levels</option>
            <option value="Low Risk">Low Risk</option>
            <option value="Medium Risk">Medium Risk</option>
            <option value="High Risk">High Risk</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={updateFilter(setStartDate)}
            aria-label="Start date"
          />

          <input
            type="date"
            value={endDate}
            onChange={updateFilter(setEndDate)}
            aria-label="End date"
          />
        </div>

        {error && <div className="inline-error">{error}</div>}

        {loading ? (
          <div className="state-box">Loading prediction history...</div>
        ) : items.length === 0 ? (
          <div className="state-box">
            No prediction records match your current filters.
          </div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Station</th>
                    <th>Inputs (Rain / Moist / Temp / Hum / Move)</th>
                    <th>Predicted Risk</th>
                    <th>Risk Probability</th>
                    <th>Model Version</th>
                    <th>Predicted At</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id}>
                      <td>#{row.id}</td>
                      <td>
                        <strong>{row.station_name}</strong>
                        <div className="muted-meta">{row.district}</div>
                      </td>
                      <td>
                        {row.rainfall}mm • {row.soil_moisture}% •{" "}
                        {row.temperature}°C • {row.humidity}% •{" "}
                        {row.ground_movement}mm/d
                      </td>
                      <td>
                        <span
                          className={`risk-badge ${getRiskBadgeClass(
                            row.risk_level
                          )}`}
                        >
                          {row.risk_level}
                        </span>
                      </td>
                      <td>{formatProbability(row.risk_score)}</td>
                      <td>
                        <code>{row.model_version}</code>
                      </td>
                      <td>{formatDateTime(row.predicted_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <span className="muted-meta">
                Page {page + 1} of {totalPages} ({total} total)
              </span>
              <div className="pill-group">
                <button
                  type="button"
                  className="secondary-btn small-btn"
                  disabled={page === 0}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => Math.max(0, p - 1));
                  }}
                >
                  <ChevronLeft size={15} /> Previous
                </button>
                <button
                  type="button"
                  className="secondary-btn small-btn"
                  disabled={page + 1 >= totalPages}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => p + 1);
                  }}
                >
                  Next <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default PredictionHistoryPage;
