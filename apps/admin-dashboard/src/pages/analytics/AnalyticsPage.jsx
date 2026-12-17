
import { useCallback, useEffect, useState } from "react";

import {
  AlertTriangle,
  RefreshCw,
  Activity,
  Users,
  CheckCircle2,
  Clock3,
  FileDown,
  BarChart3,
  UserRound,
  Wifi,
  WifiOff,
  ShieldCheck,
  PhoneCall,
  CalendarDays,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import { adminService } from "../../services/admin.service";

const COLORS = [
  "#d84b54",
  "#e79a43",
  "#4e83c4",
  "#22a184",
  "#8a70c8",
  "#64748b",
  "#b65b8d",
];

const label = (value) =>
  (value || "Unknown")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatNumber = (value) =>
  Number(value || 0).toLocaleString();

const formatMonth = (value) => {
  if (!value) return "";

  const [year, month] = value.split("-").map(Number);

  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(
    "en",
    {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }
  );
};

const formatDateTime = (value) => {
  if (!value) return "Not available";

  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

function Metric({ title, value, icon: Icon, detail }) {
  return (
    <article className="stat-card">
      <div className="stat-icon blue">
        <Icon size={21} />
      </div>

      <div className="stat-card-content">
        <span>{title}</span>
        <strong>{formatNumber(value)}</strong>
        <small>{detail}</small>
      </div>
    </article>
  );
}

function BreakdownChart({
  title,
  description,
  data,
  colors = COLORS,
}) {
  const chartData = Object.entries(data || {})
    .map(([name, value]) => ({
      name: label(name),
      value: Number(value || 0),
    }))
    .filter((item) => item.value > 0);

  return (
    <article className="module-card chart-card">
      <div className="card-heading">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>

      {chartData.length ? (
        <ResponsiveContainer width="100%" height={290}>
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={88}
              paddingAngle={3}
            >
              {chartData.map((item, index) => (
                <Cell
                  key={item.name}
                  fill={colors[index % colors.length]}
                />
              ))}
            </Pie>

            <Tooltip
              formatter={(value) => formatNumber(value)}
            />

            <Legend />
          </PieChart>
        </ResponsiveContainer>
      ) : (
        <div className="chart-empty">
          No data available.
        </div>
      )}
    </article>
  );
}

function HorizontalBreakdown({
  title,
  description,
  data,
  color = "#4e83c4",
}) {
  const chartData = Object.entries(data || {}).map(
    ([name, total]) => ({
      name: label(name),
      total: Number(total || 0),
    })
  );

  return (
    <article className="module-card chart-card">
      <div className="card-heading">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>

      {chartData.length ? (
        <ResponsiveContainer
          width="100%"
          height={Math.max(260, chartData.length * 55)}
        >
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 8, right: 20, left: 15, bottom: 8 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              horizontal={false}
            />

            <XAxis
              type="number"
              allowDecimals={false}
            />

            <YAxis
              type="category"
              dataKey="name"
              width={125}
              tickLine={false}
            />

            <Tooltip
              formatter={(value) => formatNumber(value)}
            />

            <Bar
              dataKey="total"
              name="Reports"
              fill={color}
              radius={[0, 6, 6, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div className="chart-empty">
          No data available.
        </div>
      )}
    </article>
  );
}

function MonthlyChart({
  title,
  description,
  data,
  color,
}) {
  const chartData = (data || []).map((item) => ({
    month: formatMonth(item.month),
    total: Number(item.total || 0),
  }));

  return (
    <article className="module-card chart-card">
      <div className="card-heading">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>

        <CalendarDays size={19} />
      </div>

      {chartData.length ? (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart
            data={chartData}
            margin={{ top: 12, right: 12, left: -18, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="month"
              tickLine={false}
            />

            <YAxis
              allowDecimals={false}
              tickLine={false}
            />

            <Tooltip
              formatter={(value) => [
                formatNumber(value),
                "Reports",
              ]}
            />

            <Bar
              dataKey="total"
              name="Reports"
              fill={color}
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div className="chart-empty">
          No monthly data available.
        </div>
      )}
    </article>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await adminService.getAnalytics();
      setData(result);
    } catch (err) {
      setError(err.message || "Unable to retrieve analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = () => {
    if (!data) return;

    const rows = [
      ["RESCUE-IQ ANALYTICS REPORT"],
      ["Generated At", data.generatedAt || ""],
      ["Period Start", data.period?.startDate || ""],
      ["Period End", data.period?.endDate || ""],
      [],
      ["OVERVIEW"],
      ["Metric", "Value"],
      ...Object.entries(data.overview || {}),
      [],
      ["EMERGENCY STATUS"],
      ["Status", "Count"],
      ...Object.entries(data.emergencyStatusBreakdown || {}),
      [],
      ["EMERGENCY TYPES"],
      ["Type", "Count"],
      ...Object.entries(data.emergencyTypeBreakdown || {}),
      [],
      ["REPORTING TYPE"],
      ["Reporting Type", "Count"],
      ...Object.entries(data.reportingTypeBreakdown || {}),
      [],
      ["SUBMISSION SOURCE"],
      ["Source", "Count"],
      ...Object.entries(data.submissionSourceBreakdown || {}),
      [],
      ["OFFLINE CALL STATUS"],
      ["Call Status", "Count"],
      ...Object.entries(data.offlineCallStatusBreakdown || {}),
      [],
      ["DISPATCH ELIGIBILITY"],
      ["Eligibility", "Count"],
      ...Object.entries(data.dispatchEligibilityBreakdown || {}),
      [],
      ["MEDICAL CONSENT AGGREGATES"],
      ["Metric", "Count"],
      ...Object.entries(data.medicalConsent || {}),
      [],
      ["MONTHLY INCIDENTS BY OCCURRENCE DATE"],
      ["Month", "Emergencies"],
      ...(data.monthlyEmergencies || []).map((item) => [
        item.month,
        item.total,
      ]),
      [],
      ["MONTHLY REPORTS BY RECEIVED DATE"],
      ["Month", "Reports Received"],
      ...(data.monthlyReceivedReports || []).map((item) => [
        item.month,
        item.total,
      ]),
    ];

    const escapeCsv = (value) => {
      let text = String(value ?? "");

      // Prevent spreadsheet formula execution.
      if (/^[=+\-@]/.test(text)) {
        text = `'${text}`;
      }

      return `"${text.replaceAll('"', '""')}"`;
    };

    const csv = rows
      .map((row) => row.map(escapeCsv).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "rescue-iq-analytics.csv";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  if (loading && !data) {
    return (
      <div className="state-panel">
        <div className="loading-spinner" />
        <strong>Loading analytics</strong>
        <span>Retrieving database statistics...</span>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="state-panel error-state">
        <AlertTriangle size={28} />
        <strong>Analytics unavailable</strong>
        <span>{error}</span>

        <button
          className="secondary-button"
          onClick={load}
        >
          Try again
        </button>
      </div>
    );
  }

  const overview = data?.overview || {};
  const consent = data?.medicalConsent || {};
  const dispatch = data?.dispatch || {};

  return (
    <div className="module-page">
      {/* Page heading */}
      <div className="module-heading">
        <div>
          <span className="eyebrow">
            PERFORMANCE INSIGHTS
          </span>

          <h2>Analytics & Reports</h2>

          <p>
            Monitor emergency activity, citizen reporting,
            offline synchronization and dispatch eligibility.
          </p>
        </div>

        <div className="heading-actions">
          <button
            className="secondary-button"
            onClick={load}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? "spin" : ""}
            />
            Refresh
          </button>

          <button
            className="primary-button"
            onClick={exportCsv}
            disabled={!data}
          >
            <FileDown size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="module-alert">
          <AlertTriangle size={17} />
          {error}
          <button onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      )}

      {/* Main statistics */}
      <section className="stats-grid analytics-stats">
        <Metric
          title="Total emergencies"
          value={overview.totalEmergencies}
          icon={Activity}
          detail="All recorded reports"
        />

        <Metric
          title="Open emergencies"
          value={overview.openEmergencies}
          icon={Clock3}
          detail="Currently open statuses"
        />

        <Metric
          title="Completed emergencies"
          value={overview.completedEmergencies}
          icon={CheckCircle2}
          detail="Successfully completed"
        />

        <Metric
          title="Registered citizens"
          value={overview.totalCitizens}
          icon={Users}
          detail="Total citizen records"
        />

        <Metric
          title="Total users"
          value={overview.totalUsers}
          icon={UserRound}
          detail={`${formatNumber(overview.activeUsers)} active users`}
        />

        <Metric
          title="Dispatch eligible"
          value={dispatch.eligible}
          icon={ShieldCheck}
          detail={`${formatNumber(dispatch.notEligible)} not eligible`}
        />
      </section>

      {/* Monthly trends */}
      <section className="analytics-grid">
        <MonthlyChart
          title="Monthly emergency volume"
          description="Based on original incident occurrence date"
          data={data?.monthlyEmergencies}
          color="#d84b54"
        />

        <MonthlyChart
          title="Monthly reports received"
          description="Based on when reports reached the backend"
          data={data?.monthlyReceivedReports}
          color="#4e83c4"
        />

        {/* Emergency categories */}
        <HorizontalBreakdown
          title="Emergency types"
          description="Distribution by recorded emergency category"
          data={data?.emergencyTypeBreakdown}
          color="#4e83c4"
        />

        {/* Emergency statuses */}
        <BreakdownChart
          title="Emergency status breakdown"
          description="Current status of recorded emergencies"
          data={data?.emergencyStatusBreakdown}
        />

        {/* Who reported the emergency */}
        <BreakdownChart
          title="Reporting type"
          description="Who the emergency was reported for"
          data={data?.reportingTypeBreakdown}
        />

        {/* Online and offline */}
        <BreakdownChart
          title="Submission source"
          description="Online submissions and synchronized offline reports"
          data={data?.submissionSourceBreakdown}
          colors={["#22a184", "#e79a43"]}
        />

        {/* Offline call status */}
        <HorizontalBreakdown
          title="Offline call outcomes"
          description="Recorded call outcome for offline SOS reports"
          data={data?.offlineCallStatusBreakdown}
          color="#8a70c8"
        />

        {/* Dispatch eligibility */}
        <BreakdownChart
          title="Dispatch eligibility"
          description="Reports according to their dispatch eligibility flag"
          data={data?.dispatchEligibilityBreakdown}
          colors={["#22a184", "#d84b54"]}
        />
      </section>

      {/* Medical consent and system information */}
      <section className="analytics-grid">
        <article className="module-card report-note">
          <div className="report-note-icon">
            <ShieldCheck size={22} />
          </div>

          <h3>Medical consent statistics</h3>

          <p>
            Aggregate consent counts for emergency reports.
            No medical profile details are exposed in analytics.
          </p>

          <div className="coverage-row">
            <span>SELF reports with consent</span>
            <strong>
              {formatNumber(consent.consentedSelf)}
            </strong>
          </div>

          <div className="coverage-row">
            <span>SELF reports without consent</span>
            <strong>
              {formatNumber(consent.notConsentedSelf)}
            </strong>
          </div>

          <div className="coverage-row">
            <span>SOMEONE_ELSE reports</span>
            <strong>
              {formatNumber(consent.someoneElse)}
            </strong>
          </div>

          <div className="coverage-row">
            <span>Someone-else records with consent flag</span>
            <strong>
              {formatNumber(consent.invalidSomeoneElseConsent)}
            </strong>
          </div>
        </article>

        <article className="module-card report-note">
          <div className="report-note-icon">
            <Wifi size={22} />
          </div>

          <h3>Offline synchronization</h3>

          <p>
            OFFLINE_SYNC reports are reports originally created
            offline that have reached the backend.
          </p>

          <div className="coverage-row">
            <span>Online reports</span>
            <strong>
              {formatNumber(
                data?.submissionSourceBreakdown?.ONLINE
              )}
            </strong>
          </div>

          <div className="coverage-row">
            <span>Offline synchronized reports</span>
            <strong>
              {formatNumber(
                data?.submissionSourceBreakdown?.OFFLINE_SYNC
              )}
            </strong>
          </div>

          <div className="coverage-row">
            <span>Offline reports not yet on server</span>
            <strong>Not available</strong>
          </div>

          <p className="muted-copy">
            Reports still stored on a citizen's device cannot
            be counted by this backend endpoint.
          </p>
        </article>

        <article className="module-card report-note">
          <div className="report-note-icon">
            <PhoneCall size={22} />
          </div>

          <h3>System data coverage</h3>

          <p>
            These figures are calculated from the current
            PostgreSQL records.
          </p>

          <div className="coverage-row">
            <span>Cancelled emergencies</span>
            <strong>
              {formatNumber(overview.cancelledEmergencies)}
            </strong>
          </div>

          <div className="coverage-row">
            <span>Active users</span>
            <strong>
              {formatNumber(overview.activeUsers)}
            </strong>
          </div>

          <div className="coverage-row">
            <span>Total users</span>
            <strong>
              {formatNumber(overview.totalUsers)}
            </strong>
          </div>

          <div className="coverage-row">
            <span>Not dispatch eligible</span>
            <strong>
              {formatNumber(dispatch.notEligible)}
            </strong>
          </div>
        </article>
      </section>

      {/* Report timestamp */}
      <div className="analytics-footer">
        <span>
          <CalendarDays size={15} />
          Last generated: {formatDateTime(data?.generatedAt)}
        </span>

        <span>
          Reporting period: latest six calendar months
        </span>
      </div>
    </div>
  );
}
