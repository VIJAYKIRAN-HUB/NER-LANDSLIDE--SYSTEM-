import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { formatDateTime, formatProbability, getRiskColor } from "../utils/formatters";

function RiskMap({
  stations = [],
  loading = false,
  onOpenFullMap,
  fullHeight = false,
}) {
  const validStations = stations.filter(
    (s) => Number.isFinite(s.latitude) && Number.isFinite(s.longitude)
  );

  const center =
    validStations.length > 0
      ? [validStations[0].latitude, validStations[0].longitude]
      : [25.5, 91.9];

  return (
    <div className="panel risk-map">
      <div className="panel-header">
        <div>
          <h2>Monitoring Stations Risk Map (NER)</h2>
          <span className="panel-subtitle">
            Plotted directly from PostgreSQL station coordinates
          </span>
        </div>

        {onOpenFullMap && (
          <button type="button" className="secondary-btn" onClick={onOpenFullMap}>
            View Full Map
          </button>
        )}
      </div>

      {loading ? (
        <div
          className={`state-box ${fullHeight ? "map-placeholder-tall" : "map-placeholder"}`}
        >
          Loading station coordinates...
        </div>
      ) : validStations.length === 0 ? (
        <div
          className={`state-box ${fullHeight ? "map-placeholder-tall" : "map-placeholder"}`}
        >
          No monitoring stations with coordinates available in PostgreSQL.
        </div>
      ) : (
        <MapContainer
          center={center}
          zoom={6}
          scrollWheelZoom={true}
          className={
            fullHeight ? "risk-map-container-tall" : "risk-map-container"
          }
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {validStations.map((station) => {
            const color = getRiskColor(station.latest_risk_level);
            return (
              <CircleMarker
                key={station.id}
                center={[station.latitude, station.longitude]}
                radius={fullHeight ? 13 : 11}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: 0.78,
                  weight: 2,
                }}
              >
                <Popup>
                  <div className="map-popup">
                    <strong>{station.name}</strong>
                    <div>District: {station.district}</div>
                    <div>
                      Coords: {station.latitude.toFixed(4)},{" "}
                      {station.longitude.toFixed(4)}
                    </div>
                    <hr />
                    {station.latest_reading_at ? (
                      <>
                        <div>
                          Rainfall: <strong>{station.latest_rainfall} mm</strong>
                        </div>
                        <div>
                          Soil Moisture:{" "}
                          <strong>{station.latest_soil_moisture}%</strong>
                        </div>
                        <div>
                          Ground Movement:{" "}
                          <strong>{station.latest_ground_movement} mm/day</strong>
                        </div>
                        <div>
                          Last Recorded: {formatDateTime(station.latest_reading_at)}
                        </div>
                      </>
                    ) : (
                      <div>No sensor readings recorded yet.</div>
                    )}
                    <hr />
                    <div>
                      Risk Prediction:{" "}
                      <strong>
                        {station.latest_risk_level || "No recent prediction"}
                      </strong>
                      {station.latest_risk_score !== null &&
                        station.latest_risk_score !== undefined && (
                          <> ({formatProbability(station.latest_risk_score)})</>
                        )}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      )}

      <div className="risk-legend">
        <span>
          <i className="legend low"></i> Low Risk
        </span>
        <span>
          <i className="legend moderate"></i> Medium Risk
        </span>
        <span>
          <i className="legend high"></i> High Risk
        </span>
        <span>
          <i className="legend unavailable"></i> No Recent Prediction
        </span>
      </div>
    </div>
  );
}

export default RiskMap;
