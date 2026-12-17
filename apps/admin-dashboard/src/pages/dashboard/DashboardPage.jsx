
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Ambulance,
  CheckCircle2,
  Clock3,
  RefreshCw,
  Users,
  XCircle,
  Radio,
} from "lucide-react";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

import { dashboardService } from "../../services/dashboard.service";

const STATUS_COLORS = {
  SUBMITTED: "#e58b32",
  UNDER_REVIEW: "#6476d9",
  AMBULANCE_ASSIGNED: "#2997c7",
  AMBULANCE_ON_THE_WAY: "#0d9b8a",
  AMBULANCE_ARRIVED: "#438b59",
  COMPLETED: "#23865b",
  CANCELLED: "#d65d65",
};

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

function formatStatus(status) {
  return String(status || "UNKNOWN")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function StatCard({ title, value, description, icon: Icon, tone }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}>
        <Icon size={21} />
      </div>

      <div className="stat-card-content">
        <span>{title}</span>
        <strong>{formatNumber(value)}</strong>
        <small>{description}</small>
      </div>
    </article>
  );
}

function SyncBadge({ source, callStatus }) {
  if (source === "OFFLINE_SYNC") {
    return (
      <span className="status-badge status-under_review">
        Offline sync
        {callStatus ? ` · ${formatStatus(callStatus)}` : ""}
      </span>
    );
  }

  return (
    <span className="status-badge status-ambulance_arrived">
      Online SOS
    </span>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await dashboardService.getDashboard();
      setDashboard(result);
    } catch (err) {
      setError(
        err.message || "Unable to load dashboard information."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !dashboard) {
    return (
      <div className="state-panel">
        <div className="loading-spinner" />
        <strong>Loading dashboard</strong>
        <span>Retrieving information from the server...</span>
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="state-panel error-state">
        <AlertTriangle size={30} />
        <strong>Dashboard could not be loaded</strong>
        <span>{error}</span>

        <button
          className="secondary-button"
          onClick={loadDashboard}
        >
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    );
  }

  const overview = dashboard?.overview || {};
  const breakdown = dashboard?.emergencyStatusBreakdown || {};
  const ambulanceBreakdown =
    dashboard?.ambulanceStatusBreakdown || {};

  const recentEmergencies = dashboard?.recentEmergencies || [];

  const statusData = Object.entries(breakdown).map(
    ([name, value]) => ({
      name,
      label: formatStatus(name),
      value: Number(value || 0),
    })
  );

  const totalStatusItems = statusData.reduce(
    (total, item) => total + item.value,
    0
  );

  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div>
          <span className="eyebrow">RESCUE-IQ CONTROL ROOM</span>

          <h2>Emergency response dashboard</h2>

          <p>
            Monitor citizen SOS requests, emergency activity,
            ambulance availability and rescue operations.
          </p>
        </div>

        <button
          className="secondary-button refresh-button"
          onClick={loadDashboard}
          disabled={loading}
        >
          <RefreshCw
            size={16}
            className={loading ? "spin" : ""}
          />

          {loading ? "Refreshing..." : "Refresh data"}
        </button>
      </section>

      {error && (
        <div className="inline-error">
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      {/* Emergency statistics */}
      <section className="stats-grid">
        <StatCard
          title="Total emergencies"
          value={overview.totalEmergencies}
          description="All citizen SOS reports"
          icon={AlertTriangle}
          tone="red"
        />

        <StatCard
          title="Open emergencies"
          value={overview.openEmergencies}
          description="Reports requiring response"
          icon={Clock3}
          tone="orange"
        />

        <StatCard
          title="Completed emergencies"
          value={overview.completedEmergencies}
          description="Completed rescue reports"
          icon={CheckCircle2}
          tone="green"
        />

        <StatCard
          title="Registered citizens"
          value={overview.totalCitizens}
          description="Citizen accounts"
          icon={Users}
          tone="blue"
        />
      </section>

      {/* Ambulance statistics */}
      <section className="stats-grid">
        <StatCard
          title="Total ambulances"
          value={overview.totalAmbulances}
          description="Registered fleet"
          icon={Ambulance}
          tone="blue"
        />

        <StatCard
          title="Available ambulances"
          value={overview.availableAmbulances}
          description="Ready for assignment"
          icon={CheckCircle2}
          tone="green"
        />

        <StatCard
          title="Assigned ambulances"
          value={overview.assignedAmbulances}
          description="Assigned to emergencies"
          icon={Radio}
          tone="orange"
        />

        <StatCard
          title="Active assignments"
          value={overview.activeAssignments}
          description="Current ambulance assignments"
          icon={Activity}
          tone="red"
        />
      </section>

      <section className="dashboard-grid">
        {/* Emergency chart */}
        <article className="content-card status-card">
          <div className="card-heading">
            <div>
              <h3>Emergency status breakdown</h3>
              <p>Current distribution of SOS requests</p>
            </div>

            <span className="card-heading-icon">
              <Activity size={19} />
            </span>
          </div>

          {totalStatusItems === 0 ? (
            <div className="chart-empty">
              No emergency records are available.
            </div>
          ) : (
            <div className="status-chart-layout">
              <div className="donut-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData.filter(
                        (item) => item.value > 0
                      )}
                      dataKey="value"
                      nameKey="label"
                      innerRadius={65}
                      outerRadius={91}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {statusData
                        .filter((item) => item.value > 0)
                        .map((item) => (
                          <Cell
                            key={item.name}
                            fill={
                              STATUS_COLORS[item.name] || "#94a3b8"
                            }
                          />
                        ))}
                    </Pie>

                    <Tooltip
                      formatter={(value, name) => [value, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="donut-center">
                  <strong>
                    {formatNumber(overview.totalEmergencies)}
                  </strong>
                  <span>Total reports</span>
                </div>
              </div>

              <div className="status-legend">
                {statusData.map((item) => (
                  <div className="legend-row" key={item.name}>
                    <span
                      className="legend-dot"
                      style={{
                        backgroundColor:
                          STATUS_COLORS[item.name] || "#94a3b8",
                      }}
                    />

                    <span className="legend-label">
                      {item.label}
                    </span>

                    <strong>{formatNumber(item.value)}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>

        {/* Ambulance fleet summary */}
        <article className="content-card summary-card">
          <div className="card-heading">
            <div>
              <h3>Ambulance fleet status</h3>
              <p>Current registered fleet availability</p>
            </div>

            <span className="card-heading-icon">
              <Ambulance size={19} />
            </span>
          </div>

          <div className="summary-list">
            <div className="summary-row">
              <span>Available</span>
              <strong>
                {formatNumber(ambulanceBreakdown.AVAILABLE)}
              </strong>
            </div>

            <div className="summary-row">
              <span>Assigned</span>
              <strong>
                {formatNumber(ambulanceBreakdown.ASSIGNED)}
              </strong>
            </div>

            <div className="summary-row">
              <span>On duty</span>
              <strong>
                {formatNumber(ambulanceBreakdown.ON_DUTY)}
              </strong>
            </div>

            <div className="summary-row">
              <span>Out of service</span>
              <strong>
                {formatNumber(ambulanceBreakdown.OUT_OF_SERVICE)}
              </strong>
            </div>

            <div className="summary-row">
              <span>Active fleet</span>
              <strong>
                {formatNumber(overview.activeAmbulances)}
              </strong>
            </div>
          </div>
        </article>
      </section>

      {/* System summary */}
      <section className="content-card summary-card">
        <div className="card-heading">
          <div>
            <h3>System summary</h3>
            <p>Citizen and awareness module statistics</p>
          </div>

          <span className="card-heading-icon">
            <Activity size={19} />
          </span>
        </div>

        <div className="summary-list">
          <div className="summary-row">
            <span>All registered users</span>
            <strong>{formatNumber(overview.totalUsers)}</strong>
          </div>

          <div className="summary-row">
            <span>Active users</span>
            <strong>{formatNumber(overview.activeUsers)}</strong>
          </div>

          <div className="summary-row">
            <span>Published awareness articles</span>
            <strong>
              {formatNumber(overview.publishedArticles)}
            </strong>
          </div>

          <div className="summary-row">
            <span>Total awareness articles</span>
            <strong>
              {formatNumber(overview.totalArticles)}
            </strong>
          </div>

          <div className="summary-row">
            <span>Cancelled emergencies</span>
            <strong>
              {formatNumber(overview.cancelledEmergencies)}
            </strong>
          </div>
        </div>
      </section>

      {/* Live SOS list from shared database */}
      <section className="content-card recent-card">
        <div className="card-heading recent-heading">
          <div>
            <h3>Recent citizen SOS requests</h3>
            <p>
              Latest emergency records submitted through the Citizen App
            </p>
          </div>

          <span className="records-count">
            {recentEmergencies.length} records
          </span>
        </div>

        {recentEmergencies.length === 0 ? (
          <div className="table-empty">
            <AlertTriangle size={24} />
            <strong>No emergency reports found</strong>
            <span>
              New citizen SOS requests will appear here when saved
              on the server.
            </span>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Citizen</th>
                  <th>Emergency type</th>
                  <th>Location</th>
                  <th>SOS source</th>
                  <th>Status</th>
                  <th>Reported at</th>
                </tr>
              </thead>

              <tbody>
                {recentEmergencies.map((emergency) => (
                  <tr key={emergency.id}>
                    <td>
                      <strong className="reference-number">
                        {emergency.referenceNumber || "—"}
                      </strong>
                    </td>

                    <td>
                      <div className="table-primary">
                        {emergency.citizen?.fullName ||
                          "Unknown citizen"}
                      </div>

                      <div className="table-secondary">
                        {emergency.citizen?.phone || "—"}
                      </div>
                    </td>

                    <td>{formatStatus(emergency.type)}</td>

                    <td>
                      {emergency.location?.address ||
                        (
                          emergency.location?.latitude != null &&
                          emergency.location?.longitude != null
                        )
                          ? emergency.location?.address ||
                            `${emergency.location.latitude}, ${emergency.location.longitude}`
                          : "Not provided"}
                    </td>

                    <td>
                      <SyncBadge
                        source={emergency.submissionSource}
                        callStatus={emergency.offlineCallStatus}
                      />
                    </td>

                    <td>
                      <span
                        className={`status-badge status-${String(
                          emergency.status || "unknown"
                        ).toLowerCase()}`}
                      >
                        {formatStatus(emergency.status)}
                      </span>
                    </td>

                    <td>{formatDate(emergency.occurredAt || emergency.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
