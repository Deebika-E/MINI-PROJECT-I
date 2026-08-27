import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import AppLayout from "./layouts/AppLayout";
import DashboardPage from "./pages/DashboardPage";
import PatientsPage from "./pages/PatientsPage";
import ReportsPage from "./pages/ReportsPage";
import VoiceAssistantPage from "./pages/VoiceAssistantPage";
import PrescriptionsPage from "./pages/PrescriptionsPage";
import SettingsPage from "./pages/SettingsPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import PatientDashboardPage from "./pages/PatientDashboardPage";
import NotFoundPage from "./pages/NotFoundPage";

function ProtectedRoute({ roles, children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return <div className="p-8 text-slate-600">Loading workspace...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user?.role)) {
    return <Navigate to={user?.role === "patient" ? "/patient" : "/app/dashboard"} replace />;
  }

  return children;
}

function HomeRedirect() {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return <div className="p-8 text-slate-600">Loading workspace...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role === "patient") {
    return <Navigate to="/patient" replace />;
  }

  return <Navigate to="/app/dashboard" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      <Route
        path="/app"
        element={(
          <ProtectedRoute roles={["doctor", "admin"]}>
            <AppLayout />
          </ProtectedRoute>
        )}
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="patients" element={<PatientsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="voice-assistant" element={<VoiceAssistantPage />} />
        <Route path="prescriptions" element={<PrescriptionsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route
        path="/patient"
        element={(
          <ProtectedRoute roles={["patient"]}>
            <PatientDashboardPage />
          </ProtectedRoute>
        )}
      />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
