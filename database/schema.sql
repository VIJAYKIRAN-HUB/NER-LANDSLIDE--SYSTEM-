-- NER Landslide Risk Monitoring System - PostgreSQL Schema
-- Safe, idempotent DDL preserving existing stations and sensor_readings records.

CREATE TABLE IF NOT EXISTS stations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS sensor_readings (
    id SERIAL PRIMARY KEY,
    station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE RESTRICT,
    rainfall DOUBLE PRECISION NOT NULL,
    soil_moisture DOUBLE PRECISION NOT NULL,
    temperature DOUBLE PRECISION NOT NULL,
    humidity DOUBLE PRECISION NOT NULL,
    ground_movement DOUBLE PRECISION NOT NULL,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS predictions (
    id SERIAL PRIMARY KEY,
    station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE RESTRICT,
    rainfall DOUBLE PRECISION NOT NULL,
    soil_moisture DOUBLE PRECISION NOT NULL,
    temperature DOUBLE PRECISION NOT NULL,
    humidity DOUBLE PRECISION NOT NULL,
    ground_movement DOUBLE PRECISION NOT NULL,
    risk_level VARCHAR(20) NOT NULL CHECK (risk_level IN ('Low Risk', 'Medium Risk', 'High Risk')),
    risk_score DOUBLE PRECISION,
    model_version VARCHAR(50) NOT NULL,
    predicted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS alerts (
    id SERIAL PRIMARY KEY,
    station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE RESTRICT,
    prediction_id INTEGER NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
    risk_level VARCHAR(20) NOT NULL CHECK (risk_level IN ('Low Risk', 'Medium Risk', 'High Risk')),
    risk_score DOUBLE PRECISION,
    message TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'unacknowledged' CHECK (status IN ('unacknowledged', 'acknowledged')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    acknowledged_at TIMESTAMP
);

-- Indexes for station lookups, time-series queries, predictions, and alerts
CREATE INDEX IF NOT EXISTS idx_stations_district
    ON stations (district);

CREATE INDEX IF NOT EXISTS idx_sensor_readings_station_recorded_at
    ON sensor_readings (station_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_sensor_readings_recorded_at
    ON sensor_readings (recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_predictions_station_predicted_at
    ON predictions (station_id, predicted_at DESC);

CREATE INDEX IF NOT EXISTS idx_predictions_risk_level
    ON predictions (risk_level);

CREATE INDEX IF NOT EXISTS idx_alerts_status_created_at
    ON alerts (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_alerts_station_id
    ON alerts (station_id);
