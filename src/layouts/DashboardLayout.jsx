import { Outlet } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";

function DashboardLayout({
  health,
  loading,
  error,
  onRefresh,
  unacknowledgedAlerts,
}) {
  return (
    <div className="app">
      <Sidebar unacknowledgedAlerts={unacknowledgedAlerts} />

      <main className="main-content">
        <Header health={health} loading={loading} onRefresh={onRefresh} />

        {error && (
          <div className="error-banner" role="alert">
            <AlertTriangle size={18} />
            <div>
              <strong>Database / API Connection Issue</strong>
              <p>{error}</p>
            </div>
            <button
              type="button"
              className="secondary-btn"
              onClick={onRefresh}
            >
              Retry
            </button>
          </div>
        )}

        <Outlet />
      </main>
    </div>
  );
}

export default DashboardLayout;
