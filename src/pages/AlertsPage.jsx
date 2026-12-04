import { useState } from "react";
import { AlertTriangle, Bell, CheckCircle2, Info } from "lucide-react";
import { acknowledgeAlert } from "../services/api";
import {
  formatDateTime,
  formatProbability,
  getRiskBadgeClass,
} from "../utils/formatters";

function AlertsPage({ alerts = [], loading, onAlertsChanged }) {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [acknowledgingId, setAcknowledgingId] = useState(null);
  const [error, setError] = useState("");

  const filteredAlerts =
    statusFilter === "ALL"
      ? alerts
      : alerts.filter((a) => a.status === statusFilter);

  const handleAcknowledge = async (alertId) => {
    setError("");
    setAcknowledgingId(alertId);
    try {
      await acknowledgeAlert(alertId);
      if (onAlertsChanged) await onAlertsChanged();
    } catch (err) {
      setError(err.message || "Failed to acknowledge alert.");
    } finally {
      setAcknowledgingId(null);
    }
  };

  return (
    <div className="page-stack">
      <div className="notice-banner">
        <Info size={18} />
        <div>
          <strong>Decision-Support Alert Policy:</strong> Alerts are logged
          internally in PostgreSQL whenever a High-Risk ML prediction is
          recorded. This prototype does not dispatch external SMS, email, or
          public emergency notifications.
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Early Warning Alerts &amp; Notifications</h2>
            <span className="panel-subtitle">
              Review and acknowledge High-Risk prediction alerts
            </span>
          </div>

          <div className="pill-group">
            {[
              { id: "ALL", label: "All" },
              { id: "unacknowledged", label: "Unacknowledged" },
              { id: "acknowledged", label: "Acknowledged" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`filter-pill ${
                  statusFilter === tab.id ? "active" : ""
                }`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="inline-error">{error}</div>}

        {loading ? (
          <div className="state-box">Loading alerts...</div>
        ) : filteredAlerts.length === 0 ? (
          <div className="state-box">
            <Bell size={24} className="muted-icon" />
            <p>No alerts in this view.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Alert ID</th>
                  <th>Station &amp; District</th>
                  <th>Risk Level</th>
                  <th>Risk Score</th>
                  <th>Details</th>
                  <th>Timestamp</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredAlerts.map((alert) => (
                  <tr key={alert.id}>
                    <td>#{alert.id}</td>
                    <td>
                      <strong>{alert.station_name}</strong>
                      <div className="muted-meta">{alert.district}</div>
                    </td>
                    <td>
                      <span
                        className={`risk-badge ${getRiskBadgeClass(
                          alert.risk_level
                        )}`}
                      >
                        {alert.risk_level}
                      </span>
                    </td>
                    <td>{formatProbability(alert.risk_score)}</td>
                    <td className="message-cell">{alert.message}</td>
                    <td>{formatDateTime(alert.created_at)}</td>
                    <td>
                      <span
                        className={`status-pill ${
                          alert.status === "unacknowledged"
                            ? "status-unack"
                            : "status-ack"
                        }`}
                      >
                        {alert.status === "unacknowledged" ? (
                          <AlertTriangle size={13} />
                        ) : (
                          <CheckCircle2 size={13} />
                        )}{" "}
                        {alert.status}
                      </span>
                    </td>
                    <td>
                      {alert.status === "unacknowledged" ? (
                        <button
                          type="button"
                          className="primary-btn small-btn"
                          disabled={acknowledgingId === alert.id}
                          onClick={() => handleAcknowledge(alert.id)}
                        >
                          {acknowledgingId === alert.id
                            ? "Updating..."
                            : "Acknowledge"}
                        </button>
                      ) : (
                        <span className="muted-meta">
                          Ack {formatDateTime(alert.acknowledged_at)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default AlertsPage;
