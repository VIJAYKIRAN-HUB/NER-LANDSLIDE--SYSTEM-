import { NavLink } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bell,
  Cpu,
  History,
  Info,
  LayoutDashboard,
  Map,
  Radio,
  ShieldAlert,
} from "lucide-react";

function Sidebar({ unacknowledgedAlerts = 0 }) {
  const menuItems = [
    { path: "/", name: "Overview Dashboard", icon: LayoutDashboard, end: true },
    { path: "/stations", name: "Monitoring Stations", icon: Radio },
    { path: "/analytics", name: "Sensor Analytics", icon: BarChart3 },
    { path: "/predict", name: "Landslide Risk Prediction", icon: Cpu },
    { path: "/map", name: "Risk Map", icon: Map },
    { path: "/history", name: "Prediction History", icon: History },
    {
      path: "/alerts",
      name: "Alerts and Notifications",
      icon: Bell,
      badge: unacknowledgedAlerts > 0 ? unacknowledgedAlerts : null,
    },
    { path: "/about", name: "About the Project", icon: Info },
  ];

  return (
    <aside className="sidebar">
      <div className="logo">
        <div className="logo-badge">
          <ShieldAlert size={24} />
        </div>
        <div>
          <h2>NER Landslide</h2>
          <p>Decision-Support System</p>
        </div>
      </div>

      <nav className="navigation" aria-label="Primary Navigation">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={Boolean(item.end)}
              className={({ isActive }) =>
                `nav-item ${isActive ? "active" : ""}`
              }
            >
              <Icon size={18} />
              <span className="nav-label">{item.name}</span>
              {item.badge !== null && item.badge !== undefined && (
                <span className="nav-badge">{item.badge}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <Activity size={14} />
        <span>Research Prototype • NER India</span>
      </div>
    </aside>
  );
}

export default Sidebar;
