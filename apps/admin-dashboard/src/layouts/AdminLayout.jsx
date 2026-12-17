import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";

const navigation = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Emergencies", path: "/emergencies", icon: AlertTriangle },
  { label: "Citizens", path: "/citizens", icon: Users },
  { label: "Awareness", path: "/awareness", icon: BookOpen },
  { label: "Analytics", path: "/analytics", icon: BarChart3 },
];

const pageTitles = {
  "/dashboard": "Dashboard",
  "/emergencies": "Emergency Management",
  "/citizens": "Citizen Management",
  "/awareness": "Awareness Management",
  "/analytics": "Analytics & Reports",
};

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const pageTitle = pageTitles[location.pathname] || "Administration";

  function handleLogout() {
    logout();
  }

  return (
    <div className="admin-shell">
      {mobileOpen && (
        <button
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-emblem">
            <Activity size={24} strokeWidth={2.6} />
          </div>
          <div className="sidebar-brand-text">
            <strong>RESCUE 1122</strong>
            <span>ADMIN CONSOLE</span>
          </div>
          <button
            className="sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={19} />
              <span>{label}</span>
              {label === "Emergencies" && (
                <span className="nav-live-dot" title="Emergency module" />
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-status">
            <span className="status-indicator" />
            <div>
              <strong>Protected workspace</strong>
              <span>API status checked on request</span>
            </div>
          </div>

          <button className="sidebar-logout" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Sign out</span>
          </button>

          <div className="sidebar-version">RESCUE 1122 · ADMIN PORTAL</div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </button>
            <div>
              <div className="breadcrumb">Workspace / {pageTitle}</div>
              <h1>{pageTitle}</h1>
            </div>
          </div>

          <div className="topbar-user">
            <div className="user-avatar">
              {(user?.email || "A").charAt(0).toUpperCase()}
            </div>
            <div className="topbar-user-info">
              <strong>{user?.email || "Administrator"}</strong>
              <span>Administrator</span>
            </div>
            <ChevronDown size={16} className="user-chevron" />
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>

        <footer className="admin-footer">
          <span>Rescue 1122 Administration System</span>
          <span>Emergency response management</span>
        </footer>
      </div>
    </div>
  );
}
