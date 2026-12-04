import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Bell, CheckCircle2, Clock } from "lucide-react";
import RiskCard from "../components/RiskCard";
import RiskMap from "../components/RiskMap";
import MonitoringData from "../components/MonitoringData";
import RecentReadingsTable from "../components/RecentReadingsTable";
import {
  formatDateTime,
  formatProbability,
  getRiskBadgeClass,
} from "../utils/formatters";

function OverviewPage({
  stations,
  readings,
  totalReadings,
  predictions,
  alerts,
  unacknowledgedAlerts,
  loading,
}) {
  const navigate = useNavigate();

  const lowRiskCount = stations.filter(
    (s) => s.latest_risk_level === "Low Risk"
  ).length;
  const mediumRiskCount = stations.filter(
    (s) => s.latest_risk_level === "Medium Risk"
  ).length;
  const highRiskCount = stations.filter(
    (s) => s.latest_risk_level === "High Risk"
  ).length;

  const latestReading = readings[0] || null;
  const latestRainfall =
    latestReading?.rainfall !== undefined && latestReading?.rainfall !== null
      ? `${Number(latestReading.rainfall).toFixed(1)} mm`
      : "No data";
  const latestSoilMoisture =
    latestReading?.soil_moisture !== undefined &&
    latestReading?.soil_moisture !== null
      ? `${Number(latestReading.soil_moisture).toFixed(1)}%`
      : "No data";
  const latestSource = latestReading
    ? `${latestReading.station_name || `Station #${latestReading.station_id}`}`
    : "Awaiting sensor reading";

  return (
    <div className="page-stack">
      <section className="risk-cards">
        <RiskCard
          title="Monitoring Stations"
          value={loading ? "..." : String(stations.length)}
          description="Registered in PostgreSQL"
          accent="blue"
        />
        <RiskCard
          title="Low-Risk Stations"
          value={loading ? "..." : String(lowRiskCount)}
          description="Latest ML status: Low"
          accent="green"
        />
        <RiskCard
          title="Medium-Risk Stations"
          value={loading ? "..." : String(mediumRiskCount)}
          description="Latest ML status: Medium"
          accent="yellow"
        />
        <RiskCard
          title="High-Risk Stations"
          value={loading ? "..." : String(highRiskCount)}
          description={`${unacknowledgedAlerts} unacknowledged alerts`}
          accent="red"
        />
      </section>

      <section className="risk-cards">
        <RiskCard
          title="Latest Rainfall"
          value={loading ? "..." : latestRainfall}
          description={latestSource}
          accent="blue"
        />
        <RiskCard
          title="Latest Soil Moisture"
          value={loading ? "..." : latestSoilMoisture}
          description={latestSource}
          accent="slate"
        />
        <RiskCard
          title="Sensor Readings"
          value={loading ? "..." : String(totalReadings)}
          description="Stored in sensor_readings"
          accent="slate"
        />
        <RiskCard
          title="Recent Predictions"
          value={loading ? "..." : String(predictions.length)}
          description="Latest saved ML evaluations"
          accent="blue"
        />
      </section>

      <section className="dashboard-grid">
        <RiskMap
          stations={stations}
          loading={loading}
          onOpenFullMap={() => navigate("/map")}
        />

        <MonitoringData
          stations={stations}
          readings={readings}
          loading={loading}
        />

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Recent ML Predictions</h2>
              <span className="panel-subtitle">
                Saved evaluations from PostgreSQL
              </span>
            </div>
            <Link to="/history" className="secondary-btn">
              Full History
            </Link>
          </div>

          {loading ? (
            <div className="state-box">Loading recent predictions...</div>
          ) : predictions.length === 0 ? (
            <div className="state-box">
              <Clock size={20} className="muted-icon" />
              <p>No ML predictions saved yet.</p>
              <Link to="/predict" className="primary-btn">
                Run First Prediction
              </Link>
            </div>
          ) : (
            <div className="compact-list">
              {predictions.slice(0, 5).map((pred) => (
                <div key={pred.id} className="compact-list-item">
                  <div>
                    <strong>
                      {pred.station_name || `Station #${pred.station_id}`}
                    </strong>
                    <span className="muted-meta">
                      {pred.district} • Rain {pred.rainfall} mm • Moisture{" "}
                      {pred.soil_moisture}%
                    </span>
                  </div>
                  <div className="compact-right">
                    <span className={`risk-badge ${getRiskBadgeClass(pred.risk_level)}`}>
                      {pred.risk_level}
                    </span>
                    <span className="muted-meta">
                      {formatProbability(pred.risk_score)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Recent Alerts</h2>
              <span className="panel-subtitle">
                Triggered by High-Risk ML predictions
              </span>
            </div>
            <Link to="/alerts" className="secondary-btn">
              Manage Alerts
            </Link>
          </div>

          {loading ? (
            <div className="state-box">Loading alerts...</div>
          ) : alerts.length === 0 ? (
            <div className="state-box">
              <Bell size={20} className="muted-icon" />
              <p>No alerts triggered yet.</p>
              <span className="empty-hint">
                High-risk predictions automatically create alerts here.
              </span>
            </div>
          ) : (
            <div className="compact-list">
              {alerts.slice(0, 5).map((alert) => (
                <div key={alert.id} className="compact-list-item">
                  <div className="alert-row-title">
                    {alert.status === "unacknowledged" ? (
                      <AlertTriangle size={16} className="text-red" />
                    ) : (
                      <CheckCircle2 size={16} className="text-green" />
                    )}
                    <div>
                      <strong>
                        {alert.station_name || `Station #${alert.station_id}`} (
                        {alert.district})
                      </strong>
                      <span className="muted-meta">
                        {formatDateTime(alert.created_at)}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`status-pill ${
                      alert.status === "unacknowledged"
                        ? "status-unack"
                        : "status-ack"
                    }`}
                  >
                    {alert.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <RecentReadingsTable readings={readings.slice(0, 10)} loading={loading} />
    </div>
  );
}

export default OverviewPage;
