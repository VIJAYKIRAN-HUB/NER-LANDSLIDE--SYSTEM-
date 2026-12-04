import { useMemo, useState } from "react";
import { ArrowUpDown, Eye, Plus, Search, X } from "lucide-react";
import { createStation, fetchStationReadings } from "../services/api";
import { formatDateTime, getRiskBadgeClass } from "../utils/formatters";

function StationsPage({ stations = [], loading, onDataChanged }) {
  const [search, setSearch] = useState("");
  const [districtFilter, setDistrictFilter] = useState("ALL");
  const [sortField, setSortField] = useState("id");
  const [sortDir, setSortDir] = useState("asc");

  const [selectedStation, setSelectedStation] = useState(null);
  const [stationReadings, setStationReadings] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    district: "",
    latitude: "",
    longitude: "",
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const districts = useMemo(() => {
    const unique = Array.from(
      new Set(stations.map((s) => s.district).filter(Boolean))
    );
    return unique.sort();
  }, [stations]);

  const filteredStations = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = stations.filter((station) => {
      const matchesDistrict =
        districtFilter === "ALL" || station.district === districtFilter;
      const matchesSearch =
        !q ||
        station.name.toLowerCase().includes(q) ||
        station.district.toLowerCase().includes(q);
      return matchesDistrict && matchesSearch;
    });

    return [...list].sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;
      if (typeof valA === "number" && typeof valB === "number") {
        return sortDir === "asc" ? valA - valB : valB - valA;
      }
      return sortDir === "asc"
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });
  }, [stations, search, districtFilter, sortField, sortDir]);

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const handleViewDetails = async (station) => {
    setSelectedStation(station);
    setDetailsLoading(true);
    try {
      const res = await fetchStationReadings(station.id, { limit: 10 });
      setStationReadings(res.items || []);
    } catch {
      setStationReadings([]);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleCreateStation = async (e) => {
    e.preventDefault();
    setFormError("");
    if (
      !formData.name.trim() ||
      !formData.district.trim() ||
      formData.latitude === "" ||
      formData.longitude === ""
    ) {
      setFormError("All station fields are required.");
      return;
    }

    setSubmitting(true);
    try {
      await createStation({
        name: formData.name.trim(),
        district: formData.district.trim(),
        latitude: Number(formData.latitude),
        longitude: Number(formData.longitude),
      });
      setFormData({ name: "", district: "", latitude: "", longitude: "" });
      setShowAddForm(false);
      await onDataChanged();
    } catch (err) {
      setFormError(err.message || "Failed to add monitoring station.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Monitoring Stations Directory</h2>
            <span className="panel-subtitle">
              Search, filter, sort, inspect, or register stations in PostgreSQL
            </span>
          </div>

          <button
            type="button"
            className="primary-btn"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            <Plus size={16} />
            <span>{showAddForm ? "Close Form" : "Add Station"}</span>
          </button>
        </div>

        {showAddForm && (
          <form className="inline-form-grid" onSubmit={handleCreateStation}>
            <label>
              <span>Station Name</span>
              <input
                type="text"
                placeholder="e.g. Kohima-01"
                value={formData.name}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, name: e.target.value }))
                }
              />
            </label>
            <label>
              <span>District</span>
              <input
                type="text"
                placeholder="e.g. Kohima"
                value={formData.district}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, district: e.target.value }))
                }
              />
            </label>
            <label>
              <span>Latitude</span>
              <input
                type="number"
                step="any"
                min="-90"
                max="90"
                placeholder="25.6751"
                value={formData.latitude}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, latitude: e.target.value }))
                }
              />
            </label>
            <label>
              <span>Longitude</span>
              <input
                type="number"
                step="any"
                min="-180"
                max="180"
                placeholder="94.1086"
                value={formData.longitude}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, longitude: e.target.value }))
                }
              />
            </label>
            <div className="form-submit-cell">
              <button
                type="submit"
                className="primary-btn"
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Save Station"}
              </button>
            </div>
            {formError && <div className="inline-error full-span">{formError}</div>}
          </form>
        )}

        <div className="toolbar">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search by station name or district..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="compact-select"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            aria-label="Filter stations by district"
          >
            <option value="ALL">All Districts</option>
            {districts.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="state-box">Loading monitoring stations...</div>
        ) : filteredStations.length === 0 ? (
          <div className="state-box">
            No monitoring stations match your search/filter criteria.
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>
                    <button
                      type="button"
                      className="sort-btn"
                      onClick={() => toggleSort("id")}
                    >
                      ID <ArrowUpDown size={13} />
                    </button>
                  </th>
                  <th>
                    <button
                      type="button"
                      className="sort-btn"
                      onClick={() => toggleSort("name")}
                    >
                      Station Name <ArrowUpDown size={13} />
                    </button>
                  </th>
                  <th>
                    <button
                      type="button"
                      className="sort-btn"
                      onClick={() => toggleSort("district")}
                    >
                      District <ArrowUpDown size={13} />
                    </button>
                  </th>
                  <th>Latitude</th>
                  <th>Longitude</th>
                  <th>
                    <button
                      type="button"
                      className="sort-btn"
                      onClick={() => toggleSort("latest_reading_at")}
                    >
                      Latest Reading Time <ArrowUpDown size={13} />
                    </button>
                  </th>
                  <th>Latest Risk Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStations.map((station) => (
                  <tr key={station.id}>
                    <td>#{station.id}</td>
                    <td>
                      <strong>{station.name}</strong>
                    </td>
                    <td>{station.district}</td>
                    <td>{Number(station.latitude).toFixed(4)}</td>
                    <td>{Number(station.longitude).toFixed(4)}</td>
                    <td>{formatDateTime(station.latest_reading_at)}</td>
                    <td>
                      <span
                        className={`risk-badge ${getRiskBadgeClass(
                          station.latest_risk_level
                        )}`}
                      >
                        {station.latest_risk_level || "Not Predicted"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="secondary-btn small-btn"
                        onClick={() => handleViewDetails(station)}
                      >
                        <Eye size={14} /> Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedStation && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>
                Station Details: {selectedStation.name} (
                {selectedStation.district})
              </h2>
              <span className="panel-subtitle">
                Coordinates: {selectedStation.latitude.toFixed(4)},{" "}
                {selectedStation.longitude.toFixed(4)} • Total Readings:{" "}
                {selectedStation.total_readings}
              </span>
            </div>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setSelectedStation(null)}
            >
              <X size={15} /> Close
            </button>
          </div>

          {detailsLoading ? (
            <div className="state-box">Loading station readings...</div>
          ) : stationReadings.length === 0 ? (
            <div className="state-box">
              No sensor readings recorded for {selectedStation.name} yet.
            </div>
          ) : (
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Reading ID</th>
                    <th>Rainfall (mm)</th>
                    <th>Soil Moisture (%)</th>
                    <th>Temp (°C)</th>
                    <th>Humidity (%)</th>
                    <th>Ground Movement (mm/day)</th>
                    <th>Recorded At</th>
                  </tr>
                </thead>
                <tbody>
                  {stationReadings.map((r) => (
                    <tr key={r.id}>
                      <td>#{r.id}</td>
                      <td>{Number(r.rainfall).toFixed(1)}</td>
                      <td>{Number(r.soil_moisture).toFixed(1)}</td>
                      <td>{Number(r.temperature).toFixed(1)}</td>
                      <td>{Number(r.humidity).toFixed(1)}</td>
                      <td>{Number(r.ground_movement).toFixed(2)}</td>
                      <td>{formatDateTime(r.recorded_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default StationsPage;
