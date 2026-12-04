const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

/**
 * Shared fetch wrapper that parses FastAPI JSON responses and surfaces
 * backend validation/error messages cleanly.
 */
async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    payload = await response.json();
  }

  if (!response.ok) {
    const detail =
      payload?.detail && typeof payload.detail === "string"
        ? payload.detail
        : Array.isArray(payload?.detail)
          ? payload.detail.map((err) => err.msg).join("; ")
          : `Request failed with status ${response.status}`;
    const error = new Error(detail);
    error.status = response.status;
    throw error;
  }

  return payload;
}

export async function fetchHealth() {
  try {
    const response = await fetch(`${API_URL}/health`);
    const payload = await response.json();
    return {
      reachable: true,
      httpStatus: response.status,
      ...payload,
    };
  } catch {
    return {
      reachable: false,
      status: "offline",
      database: "unreachable",
    };
  }
}

export async function fetchStations({ district, search } = {}) {
  const params = new URLSearchParams();
  if (district) params.set("district", district);
  if (search) params.set("search", search);
  const query = params.toString();
  return request(`/stations${query ? `?${query}` : ""}`);
}

export async function fetchStationById(stationId) {
  return request(`/stations/${stationId}`);
}

export async function createStation(data) {
  return request("/stations", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateStation(stationId, data) {
  return request(`/stations/${stationId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function fetchReadings({
  stationId,
  district,
  startDate,
  endDate,
  limit = 100,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();
  if (stationId) params.set("station_id", String(stationId));
  if (district) params.set("district", district);
  if (startDate) params.set("start_date", startDate);
  if (endDate) params.set("end_date", endDate);
  params.set("limit", String(limit));
  params.set("offset", String(offset));

  return request(`/readings?${params.toString()}`);
}

export async function fetchStationReadings(
  stationId,
  { limit = 50, offset = 0 } = {}
) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  return request(`/stations/${stationId}/readings?${params.toString()}`);
}

export async function createReading(data) {
  return request("/readings", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function predictRisk(data) {
  return request("/predict", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function fetchPredictions({
  stationId,
  riskLevel,
  search,
  startDate,
  endDate,
  limit = 15,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();
  if (stationId) params.set("station_id", String(stationId));
  if (riskLevel) params.set("risk_level", riskLevel);
  if (search) params.set("search", search);
  if (startDate) params.set("start_date", startDate);
  if (endDate) params.set("end_date", endDate);
  params.set("limit", String(limit));
  params.set("offset", String(offset));

  return request(`/predictions?${params.toString()}`);
}

export async function fetchPredictionById(predictionId) {
  return request(`/predictions/${predictionId}`);
}

export async function fetchAlerts({
  status,
  stationId,
  limit = 50,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (stationId) params.set("station_id", String(stationId));
  params.set("limit", String(limit));
  params.set("offset", String(offset));

  return request(`/alerts?${params.toString()}`);
}

export async function acknowledgeAlert(alertId) {
  return request(`/alerts/${alertId}/acknowledge`, {
    method: "PUT",
  });
}

export async function fetchModelInfo() {
  return request("/model-info");
}
