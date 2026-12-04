import { useState } from "react";
import {
  Activity,
  CloudRain,
  Droplets,
  Mountain,
  Thermometer,
  Wind,
} from "lucide-react";

function formatTimestamp(isoString) {
  if (!isoString) return "No timestamp";
  const date = new Date(isoString);
  return Number.isNaN(date.getTime()) ? isoString : date.toLocaleString();
}

function MonitoringData({ stations, readings, loading }) {
  const [selectedStationId, setSelectedStationId] = useState("latest");

  const activeStation =
    selectedStationId === "latest"
      ? null
      : stations.find((st) => String(st.id) === selectedStationId);

  const latestReading = activeStation
    ? {
        station_name: activeStation.name,
        district: activeStation.district,
        rainfall: activeStation.latest_rainfall,
        soil_moisture: activeStation.latest_soil_moisture,
        ground_movement: activeStation.latest_ground_movement,
        humidity: activeStation.latest_humidity,
        temperature: activeStation.latest_temperature,
        recorded_at: activeStation.latest_reading_at,
      }
    : readings[0] || null;

  const hasValues =
    latestReading &&
    latestReading.rainfall !== null &&
    latestReading.rainfall !== undefined;

  return (
    <div className="panel monitoring">
      <div className="panel-header">
        <div>
          <h2>Latest Sensor Telemetry</h2>
          <span className="panel-subtitle">
            Stored readings from PostgreSQL
          </span>
        </div>

        {stations.length > 0 && (
          <select
            className="compact-select"
            value={selectedStationId}
            onChange={(e) => setSelectedStationId(e.target.value)}
            aria-label="Filter telemetry by station"
          >
            <option value="latest">Most Recent Reading</option>
            {stations.map((station) => (
              <option key={station.id} value={String(station.id)}>
                {station.name} ({station.district})
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="state-box">Loading latest sensor readings...</div>
      ) : !hasValues ? (
        <div className="state-box">
          No sensor readings found for this selection yet.
        </div>
      ) : (
        <>
          <div className="telemetry-meta">
            <Activity size={14} />
            <span>
              <strong>{latestReading.station_name || "Station"}</strong>
              {latestReading.district ? ` (${latestReading.district})` : ""} •{" "}
              {formatTimestamp(latestReading.recorded_at)}
            </span>
          </div>

          <div className="monitor-item">
            <span className="monitor-label">
              <CloudRain size={16} /> Rainfall
            </span>
            <strong>{Number(latestReading.rainfall).toFixed(1)} mm</strong>
          </div>

          <div className="monitor-item">
            <span className="monitor-label">
              <Droplets size={16} /> Soil Moisture
            </span>
            <strong>{Number(latestReading.soil_moisture).toFixed(1)}%</strong>
          </div>

          <div className="monitor-item">
            <span className="monitor-label">
              <Mountain size={16} /> Ground Movement
            </span>
            <strong>
              {Number(latestReading.ground_movement).toFixed(2)} mm/day
            </strong>
          </div>

          <div className="monitor-item">
            <span className="monitor-label">
              <Wind size={16} /> Humidity
            </span>
            <strong>{Number(latestReading.humidity).toFixed(1)}%</strong>
          </div>

          <div className="monitor-item">
            <span className="monitor-label">
              <Thermometer size={16} /> Temperature
            </span>
            <strong>{Number(latestReading.temperature).toFixed(1)} °C</strong>
          </div>
        </>
      )}
    </div>
  );
}

export default MonitoringData;
