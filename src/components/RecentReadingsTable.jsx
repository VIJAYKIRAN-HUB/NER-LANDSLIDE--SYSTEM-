function formatDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  return Number.isNaN(date.getTime()) ? isoString : date.toLocaleString();
}

function RecentReadingsTable({ readings = [], loading = false }) {
  return (
    <div className="panel table-panel">
      <div className="panel-header">
        <div>
          <h2>Recent Sensor Readings (PostgreSQL)</h2>
          <span className="panel-subtitle">
            Live records fetched from FastAPI GET /readings
          </span>
        </div>
      </div>

      {loading ? (
        <div className="state-box">Loading sensor readings table...</div>
      ) : readings.length === 0 ? (
        <div className="state-box">
          No sensor readings available in PostgreSQL yet.
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Station</th>
                <th>District</th>
                <th>Rainfall (mm)</th>
                <th>Soil Moisture (%)</th>
                <th>Temp (°C)</th>
                <th>Humidity (%)</th>
                <th>Movement (mm/day)</th>
                <th>Recorded At</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((row) => (
                <tr key={row.id}>
                  <td>#{row.id}</td>
                  <td>
                    <strong>{row.station_name || `Station ${row.station_id}`}</strong>
                  </td>
                  <td>{row.district || "—"}</td>
                  <td>{Number(row.rainfall).toFixed(1)}</td>
                  <td>{Number(row.soil_moisture).toFixed(1)}</td>
                  <td>{Number(row.temperature).toFixed(1)}</td>
                  <td>{Number(row.humidity).toFixed(1)}</td>
                  <td>{Number(row.ground_movement).toFixed(2)}</td>
                  <td>{formatDateTime(row.recorded_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default RecentReadingsTable;
