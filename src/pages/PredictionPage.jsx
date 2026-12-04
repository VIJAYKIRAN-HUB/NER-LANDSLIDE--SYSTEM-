import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Info,
  Sparkles,
} from "lucide-react";
import { predictRisk } from "../services/api";
import {
  formatDateTime,
  formatProbability,
  getRiskBadgeClass,
} from "../utils/formatters";

function PredictionPage({ stations = [], onPredictionSaved }) {
  const [stationId, setStationId] = useState("");
  const [rainfall, setRainfall] = useState("");
  const [soilMoisture, setSoilMoisture] = useState("");
  const [temperature, setTemperature] = useState("");
  const [humidity, setHumidity] = useState("");
  const [groundMovement, setGroundMovement] = useState("");

  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const activeStationId =
    stationId || (stations[0]?.id ? String(stations[0].id) : "");

  const handleLoadLatestFromStation = () => {
    const station = stations.find((s) => String(s.id) === activeStationId);
    if (!station || station.latest_rainfall === null || station.latest_rainfall === undefined) {
      setError("Selected station has no stored sensor readings to prefill.");
      return;
    }
    setError("");
    setRainfall(String(station.latest_rainfall));
    setSoilMoisture(String(station.latest_soil_moisture));
    setTemperature(String(station.latest_temperature));
    setHumidity(String(station.latest_humidity));
    setGroundMovement(String(station.latest_ground_movement));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!activeStationId) {
      setError("Please select a monitoring station.");
      return;
    }

    const values = [rainfall, soilMoisture, temperature, humidity, groundMovement];
    if (values.some((v) => v === "" || Number.isNaN(Number(v)))) {
      setError("All five sensor inputs are required numeric values.");
      return;
    }

    if (Number(rainfall) < 0 || Number(groundMovement) < 0) {
      setError("Rainfall and ground movement cannot be negative.");
      return;
    }
    if (
      Number(soilMoisture) < 0 ||
      Number(soilMoisture) > 100 ||
      Number(humidity) < 0 ||
      Number(humidity) > 100
    ) {
      setError("Soil moisture and humidity must be between 0% and 100%.");
      return;
    }

    setLoading(true);
    try {
      const response = await predictRisk({
        station_id: Number(activeStationId),
        rainfall: Number(rainfall),
        soil_moisture: Number(soilMoisture),
        temperature: Number(temperature),
        humidity: Number(humidity),
        ground_movement: Number(groundMovement),
      });
      setResult(response);
      if (onPredictionSaved) {
        await onPredictionSaved();
      }
    } catch (err) {
      setError(err.message || "Prediction request failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="notice-banner">
        <Info size={18} />
        <div>
          <strong>Research Prototype &amp; Decision-Support Notice:</strong>{" "}
          Predictions are produced by a Scikit-learn classifier trained on a
          synthetic demonstration dataset. Use outputs for academic evaluation
          and decision-support only—not as validated real-world emergency
          warnings.
        </div>
      </div>

      <div className="prediction-layout">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>ML Landslide Risk Prediction</h2>
              <span className="panel-subtitle">
                Sends validated sensor parameters to FastAPI POST /predict
              </span>
            </div>
            <button
              type="button"
              className="secondary-btn"
              onClick={handleLoadLatestFromStation}
              disabled={!activeStationId}
            >
              <Sparkles size={14} /> Prefill Latest Reading
            </button>
          </div>

          <form className="prediction-form-full" onSubmit={handleSubmit}>
            <label className="full-span">
              <span>Monitoring Station</span>
              <select
                value={activeStationId}
                onChange={(e) => setStationId(e.target.value)}
              >
                {stations.length === 0 ? (
                  <option value="">No stations available</option>
                ) : (
                  stations.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name} — {s.district}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label>
              <span>Rainfall (mm)</span>
              <input
                type="number"
                step="any"
                min="0"
                max="2000"
                placeholder="e.g. 135.5"
                value={rainfall}
                onChange={(e) => setRainfall(e.target.value)}
              />
            </label>

            <label>
              <span>Soil Moisture (%)</span>
              <input
                type="number"
                step="any"
                min="0"
                max="100"
                placeholder="e.g. 78.0"
                value={soilMoisture}
                onChange={(e) => setSoilMoisture(e.target.value)}
              />
            </label>

            <label>
              <span>Temperature (°C)</span>
              <input
                type="number"
                step="any"
                min="-20"
                max="60"
                placeholder="e.g. 21.5"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
              />
            </label>

            <label>
              <span>Humidity (%)</span>
              <input
                type="number"
                step="any"
                min="0"
                max="100"
                placeholder="e.g. 91.0"
                value={humidity}
                onChange={(e) => setHumidity(e.target.value)}
              />
            </label>

            <label className="full-span">
              <span>Ground Movement (mm/day)</span>
              <input
                type="number"
                step="any"
                min="0"
                max="1000"
                placeholder="e.g. 3.8"
                value={groundMovement}
                onChange={(e) => setGroundMovement(e.target.value)}
              />
            </label>

            {error && (
              <div className="inline-error full-span">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="primary-btn full-span"
              disabled={loading || stations.length === 0}
            >
              <Cpu size={16} />
              <span>
                {loading ? "Running ML Inference..." : "Predict Landslide Risk"}
              </span>
            </button>
          </form>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Prediction Output &amp; Interpretation</h2>
              <span className="panel-subtitle">
                Model classification, class probabilities, and persisted record
              </span>
            </div>
          </div>

          {!result ? (
            <div className="state-box tall-state">
              <Cpu size={28} className="muted-icon" />
              <p>
                Submit sensor parameters to run the serialized Scikit-learn
                model and store the result in PostgreSQL.
              </p>
            </div>
          ) : (
            <div className="prediction-output">
              <div className="output-header">
                <div>
                  <span className="muted-meta">Predicted Risk Category</span>
                  <div style={{ marginTop: "6px" }}>
                    <span
                      className={`risk-badge large-badge ${getRiskBadgeClass(
                        result.risk_level
                      )}`}
                    >
                      {result.risk_level}
                    </span>
                  </div>
                </div>

                <div className="output-score">
                  <span className="muted-meta">Model Class Probability</span>
                  <strong>{formatProbability(result.risk_score)}</strong>
                </div>
              </div>

              {result.class_probabilities && (
                <div className="prob-breakdown">
                  <h3>Class Probability Distribution</h3>
                  {Object.entries(result.class_probabilities).map(
                    ([label, prob]) => (
                      <div key={label} className="prob-row">
                        <div className="prob-label-row">
                          <span>{label}</span>
                          <strong>{formatProbability(prob)}</strong>
                        </div>
                        <div className="prob-track">
                          <div
                            className={`prob-fill ${getRiskBadgeClass(label)}`}
                            style={{ width: `${Math.round(prob * 100)}%` }}
                          />
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}

              <div className="guidance-box">
                <h3>Interpretation</h3>
                <p>{result.explanation}</p>
                <h3 style={{ marginTop: "12px" }}>
                  Decision-Support Recommendation
                </h3>
                <p>{result.recommendation}</p>
              </div>

              <div className="persistence-meta">
                <CheckCircle2 size={15} className="text-green" />
                <span>
                  Saved as Prediction <strong>#{result.id}</strong> for{" "}
                  <strong>{result.station_name}</strong> ({result.district}) •{" "}
                  {formatDateTime(result.predicted_at)} • Model:{" "}
                  <code>{result.model_version}</code>
                </span>
              </div>

              {result.alert_created && (
                <div className="inline-error">
                  <AlertTriangle size={16} />
                  <span>
                    High-Risk alert automatically logged in{" "}
                    <strong>Alerts and Notifications</strong>.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PredictionPage;
