import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import "./App.css";

import {
  fetchAlerts,
  fetchHealth,
  fetchPredictions,
  fetchReadings,
  fetchStations,
} from "./services/api";
import DashboardLayout from "./layouts/DashboardLayout";
import OverviewPage from "./pages/OverviewPage";
import StationsPage from "./pages/StationsPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import PredictionPage from "./pages/PredictionPage";
import RiskMapPage from "./pages/RiskMapPage";
import PredictionHistoryPage from "./pages/PredictionHistoryPage";
import AlertsPage from "./pages/AlertsPage";
import AboutPage from "./pages/AboutPage";

function App() {
  const [health, setHealth] = useState(null);
  const [stations, setStations] = useState([]);
  const [readings, setReadings] = useState([]);
  const [totalReadings, setTotalReadings] = useState(0);
  const [predictions, setPredictions] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [unacknowledgedAlerts, setUnacknowledgedAlerts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function syncSystemState() {
      const healthData = await fetchHealth();
      if (cancelled) return;
      setHealth(healthData);

      try {
        const [stationsRes, readingsRes, predictionsRes, alertsRes] =
          await Promise.all([
            fetchStations(),
            fetchReadings({ limit: 50, offset: 0 }),
            fetchPredictions({ limit: 10, offset: 0 }),
            fetchAlerts({ limit: 50, offset: 0 }),
          ]);

        if (cancelled) return;
        setStations(stationsRes.items || []);
        setReadings(readingsRes.items || []);
        setTotalReadings(
          readingsRes.total ?? (readingsRes.items?.length || 0)
        );
        setPredictions(predictionsRes.items || []);
        setAlerts(alertsRes.items || []);
        setUnacknowledgedAlerts(alertsRes.unacknowledged_count || 0);
        setError("");
      } catch (err) {
        if (cancelled) return;
        setError(
          err.message ||
            "Could not load system data from FastAPI / PostgreSQL."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    syncSystemState();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setReloadTick((prev) => prev + 1);
  };

  return (
    <Routes>
      <Route
        element={
          <DashboardLayout
            health={health}
            loading={loading}
            error={error}
            onRefresh={handleRefresh}
            unacknowledgedAlerts={unacknowledgedAlerts}
          />
        }
      >
        <Route
          path="/"
          element={
            <OverviewPage
              stations={stations}
              readings={readings}
              totalReadings={totalReadings}
              predictions={predictions}
              alerts={alerts}
              unacknowledgedAlerts={unacknowledgedAlerts}
              loading={loading}
            />
          }
        />
        <Route
          path="/stations"
          element={
            <StationsPage
              stations={stations}
              loading={loading}
              onDataChanged={handleRefresh}
            />
          }
        />
        <Route
          path="/analytics"
          element={
            <AnalyticsPage stations={stations} onDataChanged={handleRefresh} />
          }
        />
        <Route
          path="/predict"
          element={
            <PredictionPage
              stations={stations}
              onPredictionSaved={handleRefresh}
            />
          }
        />
        <Route
          path="/map"
          element={<RiskMapPage stations={stations} loading={loading} />}
        />
        <Route
          path="/history"
          element={<PredictionHistoryPage stations={stations} />}
        />
        <Route
          path="/alerts"
          element={
            <AlertsPage
              alerts={alerts}
              loading={loading}
              onAlertsChanged={handleRefresh}
            />
          }
        />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
