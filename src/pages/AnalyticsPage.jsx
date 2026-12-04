import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import SensorTrendChart from "../charts/SensorTrendChart";
import { createReading, fetchReadings } from "../services/api";

const SENSOR_METRICS = [
  { key: "rainfall", title: "Rainfall Trend", unit: "mm", color: "#2563eb" },
  {
    key: "soil_moisture",
    title: "Soil Moisture Trend",
    unit: "%",
    color: "#0284c7",
  },
  {
    key: "temperature",
    title: "Temperature Trend",
    unit: "°C",
    color: "#ea580c",
  },
  { key: "humidity", title: "Humidity Trend", unit: "%", color: "#0d9488" },
  {
    key: "ground_movement",
    title: "Ground Movement Trend",
    unit: "mm/day",
    color: "#dc2626",
  },
];

function AnalyticsPage({ stations = [], onDataChanged }) {
  const [stationId, setStationId] = useState("");
  const [district, setDistrict] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedMetric, setSelectedMetric] = useState("ALL");

  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [showAddReading, setShowAddReading] = useState(false);
  const [newReading, setNewReading] = useState({
    station_id: "",
    rainfall: "",
    soil_moisture: "",
    temperature: "",
    humidity: "",
    ground_movement: "",
  });
  const [readingError, setReadingError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const districts = useMemo(
    () =>
      Array.from(new Set(stations.map((s) => s.district).filter(Boolean))).sort(),
    [stations]
  );

  useEffect(() => {
    let cancelled = false;
    async function loadFiltered() {
      try {
        const res = await fetchReadings({
          stationId: stationId || undefined,
          district: district || undefined,
          startDate: startDate ? `${startDate}T00:00:00` : undefined,
          endDate: endDate ? `${endDate}T23:59:59` : undefined,
          limit: 200,
          offset: 0,
        });
        if (cancelled) return;
        setReadings(res.items || []);
        setError("");
      } catch (err) {
        if (cancelled) return;
        setError(err.message || "Failed to load analytics readings.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadFiltered();
    return () => {
      cancelled = true;
    };
  }, [stationId, district, startDate, endDate, reloadTick]);

  const handleFilterChange = (setter) => (e) => {
    setLoading(true);
    setter(e.target.value);
  };

  const handleResetFilters = () => {
    setLoading(true);
    setStationId("");
    setDistrict("");
    setStartDate("");
    setEndDate("");
    setSelectedMetric("ALL");
  };

  const handleCreateReading = async (e) => {
    e.preventDefault();
    setReadingError("");
    const targetStation = newReading.station_id || (stations[0]?.id ? String(stations[0].id) : "");
    if (!targetStation) {
      setReadingError("Please select a station.");
      return;
    }

    const numericFields = [
      "rainfall",
      "soil_moisture",
      "temperature",
      "humidity",
      "ground_movement",
    ];
    if (numericFields.some((f) => newReading[f] === "")) {
      setReadingError("Please fill in all five sensor parameters.");
      return;
    }

    setSubmitting(true);
    try {
      await createReading({
        station_id: Number(targetStation),
        rainfall: Number(newReading.rainfall),
        soil_moisture: Number(newReading.soil_moisture),
        temperature: Number(newReading.temperature),
        humidity: Number(newReading.humidity),
        ground_movement: Number(newReading.ground_movement),
      });
      setNewReading({
        station_id: targetStation,
        rainfall: "",
        soil_moisture: "",
        temperature: "",
        humidity: "",
        ground_movement: "",
      });
      setShowAddReading(false);
      setLoading(true);
      setReloadTick((prev) => prev + 1);
      if (onDataChanged) await onDataChanged();
    } catch (err) {
      setReadingError(err.message || "Failed to save sensor reading.");
    } finally {
      setSubmitting(false);
    }
  };

  const visibleMetrics =
    selectedMetric === "ALL"
      ? SENSOR_METRICS
      : SENSOR_METRICS.filter((m) => m.key === selectedMetric);

  return (
    <div className="page-stack">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Sensor Analytics &amp; Environmental Trends</h2>
            <span className="panel-subtitle">
              Real-time queries over PostgreSQL sensor_readings using Recharts
            </span>
          </div>

          <button
            type="button"
            className="primary-btn"
            onClick={() => setShowAddReading((prev) => !prev)}
          >
            <Plus size={16} />
            <span>{showAddReading ? "Close Form" : "Record Sensor Reading"}</span>
          </button>
        </div>

        {showAddReading && (
          <form className="inline-form-grid" onSubmit={handleCreateReading}>
            <label>
              <span>Station</span>
              <select
                value={newReading.station_id || (stations[0]?.id ? String(stations[0].id) : "")}
                onChange={(e) =>
                  setNewReading((p) => ({ ...p, station_id: e.target.value }))
                }
              >
                {stations.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name} ({s.district})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Rainfall (mm)</span>
              <input
                type="number"
                step="any"
                min="0"
                value={newReading.rainfall}
                onChange={(e) =>
                  setNewReading((p) => ({ ...p, rainfall: e.target.value }))
                }
              />
            </label>
            <label>
              <span>Soil Moisture (%)</span>
              <input
                type="number"
                step="any"
                min="0"
                max="100"
                value={newReading.soil_moisture}
                onChange={(e) =>
                  setNewReading((p) => ({ ...p, soil_moisture: e.target.value }))
                }
              />
            </label>
            <label>
              <span>Temperature (°C)</span>
              <input
                type="number"
                step="any"
                value={newReading.temperature}
                onChange={(e) =>
                  setNewReading((p) => ({ ...p, temperature: e.target.value }))
                }
              />
            </label>
            <label>
              <span>Humidity (%)</span>
              <input
                type="number"
                step="any"
                min="0"
                max="100"
                value={newReading.humidity}
                onChange={(e) =>
                  setNewReading((p) => ({ ...p, humidity: e.target.value }))
                }
              />
            </label>
            <label>
              <span>Ground Movement (mm/day)</span>
              <input
                type="number"
                step="any"
                min="0"
                value={newReading.ground_movement}
                onChange={(e) =>
                  setNewReading((p) => ({
                    ...p,
                    ground_movement: e.target.value,
                  }))
                }
              />
            </label>
            <div className="form-submit-cell">
              <button type="submit" className="primary-btn" disabled={submitting}>
                {submitting ? "Saving..." : "Save Reading"}
              </button>
            </div>
            {readingError && (
              <div className="inline-error full-span">{readingError}</div>
            )}
          </form>
        )}

        <div className="filter-grid">
          <label>
            <span>Station</span>
            <select
              value={stationId}
              onChange={handleFilterChange(setStationId)}
            >
              <option value="">All Stations</option>
              {stations.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name} ({s.district})
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>District</span>
            <select value={district} onChange={handleFilterChange(setDistrict)}>
              <option value="">All Districts</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Start Date</span>
            <input
              type="date"
              value={startDate}
              onChange={handleFilterChange(setStartDate)}
            />
          </label>

          <label>
            <span>End Date</span>
            <input
              type="date"
              value={endDate}
              onChange={handleFilterChange(setEndDate)}
            />
          </label>

          <label>
            <span>Sensor Parameter</span>
            <select
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value)}
            >
              <option value="ALL">All 5 Parameters</option>
              {SENSOR_METRICS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.title}
                </option>
              ))}
            </select>
          </label>

          <div className="form-submit-cell">
            <button
              type="button"
              className="secondary-btn"
              onClick={handleResetFilters}
            >
              Reset Filters
            </button>
          </div>
        </div>

        {error && <div className="inline-error">{error}</div>}
      </div>

      {loading ? (
        <div className="panel state-box">Loading sensor trend charts...</div>
      ) : (
        <div className="charts-grid">
          {visibleMetrics.map((metric) => (
            <SensorTrendChart
              key={metric.key}
              data={readings}
              dataKey={metric.key}
              title={metric.title}
              unit={metric.unit}
              color={metric.color}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default AnalyticsPage;
