import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/common/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import AdminLayout from "./layouts/AdminLayout";
import LoginPage from "./pages/auth/LoginPage";
import DashboardPage from "./pages/dashboard/DashboardPage";
import EmergenciesPage from "./pages/emergencies/EmergenciesPage";
import CitizensPage from "./pages/citizens/CitizensPage";
import AwarenessPage from "./pages/awareness/AwarenessPage";
import AnalyticsPage from "./pages/analytics/AnalyticsPage";
import TriagePage from "./pages/triage/TriagePage";
import HospitalPortal from "./pages/hospital/HospitalPortal";
import HospitalsPage from "./pages/hospitals/HospitalsPage";
import "./styles/admin-modules.css";

function HomeRedirect() {
  const { isAuthenticated } = useAuth();
  return <Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />;
}

export default function App() {
  return <Routes>
    <Route path="/" element={<HomeRedirect />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/hospital" element={<HospitalPortal />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<AdminLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/emergencies" element={<EmergenciesPage />} />
        <Route path="/triage" element={<TriagePage />} />
        <Route path="/hospitals" element={<HospitalsPage />} />
        <Route path="/citizens" element={<CitizensPage />} />
        <Route path="/awareness" element={<AwarenessPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
      </Route>
    </Route>
    <Route path="*" element={<HomeRedirect />} />
  </Routes>;
}
