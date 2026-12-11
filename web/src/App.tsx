import { BrowserRouter, Route, Routes } from "react-router-dom";
import RequireAuth from "./auth/RequireAuth.tsx";
import RequireRole from "./auth/RequireRole.tsx";
import RootLayout from "./layouts/RootLayout.tsx";
import DashboardPage from "./pages/DashboardPage.tsx";
import LoginPage from "./pages/LoginPage.tsx";
import RegisterPage from "./pages/RegisterPage.tsx";
import VerifyEmailPage from "./pages/VerifyEmailPage.tsx";
import ForgotPasswordPage from "./pages/ForgotPasswordPage.tsx";
import ResetPasswordPage from "./pages/ResetPasswordPage.tsx";
import OAuthCallbackPage from "./pages/OAuthCallbackPage.tsx";
import ScreeningPage from "./pages/ScreeningPage.tsx";
import DonorMatchesPage from "./pages/DonorMatchesPage.tsx";
import DonorAppointmentsPage from "./pages/DonorAppointmentsPage.tsx";
import DonorAppointmentDetailPage from "./pages/DonorAppointmentDetailPage.tsx";
import DonorProfilePage from "./pages/DonorProfilePage.tsx";
import DonorRecordsPage from "./pages/DonorRecordsPage.tsx";
import DonorRecordDetailPage from "./pages/DonorRecordDetailPage.tsx";
import SettingsPage from "./pages/SettingsPage.tsx";
import RequestsPage from "./pages/RequestsPage.tsx";
import NewRequestPage from "./pages/NewRequestPage.tsx";
import RequestDetailPage from "./pages/RequestDetailPage.tsx";
import EditRequestPage from "./pages/EditRequestPage.tsx";
import AppointmentsPage from "./pages/AppointmentsPage.tsx";
import ClinicSlotsPage from "./pages/ClinicSlotsPage.tsx";
import ClinicRecordsPage from "./pages/ClinicRecordsPage.tsx";
import ClinicRecordDetailPage from "./pages/ClinicRecordDetailPage.tsx";
import ClinicsPage from "./pages/ClinicsPage.tsx";
import NewClinicPage from "./pages/NewClinicPage.tsx";
import EditClinicPage from "./pages/EditClinicPage.tsx";
import ClinicDetailPage from "./pages/ClinicDetailPage.tsx";
import ActivityPage from "./pages/ActivityPage.tsx";
import NotFoundPage from "./pages/NotFoundPage.tsx";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/oauth/callback" element={<OAuthCallbackPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<RootLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="settings" element={<SettingsPage />} />

            {/* Donor-only */}
            <Route element={<RequireRole roles={["donor"]} />}>
              <Route path="screening" element={<ScreeningPage />} />
              <Route path="donor/matches" element={<DonorMatchesPage />} />
              <Route
                path="donor/appointments"
                element={<DonorAppointmentsPage />}
              />
              <Route
                path="donor/appointments/:id"
                element={<DonorAppointmentDetailPage />}
              />
              <Route path="donor/profile" element={<DonorProfilePage />} />
              <Route path="donor/records" element={<DonorRecordsPage />} />
              <Route
                path="donor/records/:id"
                element={<DonorRecordDetailPage />}
              />
            </Route>

            {/* Clinic staff only */}
            <Route
              element={
                <RequireRole roles={["clinic_employee", "clinic_admin"]} />
              }
            >
              <Route path="requests" element={<RequestsPage />} />
              <Route path="requests/new" element={<NewRequestPage />} />
              <Route path="requests/:id" element={<RequestDetailPage />} />
              <Route path="requests/:id/edit" element={<EditRequestPage />} />
              <Route path="appointments" element={<AppointmentsPage />} />
              <Route path="slots" element={<ClinicSlotsPage />} />
              <Route path="records" element={<ClinicRecordsPage />} />
              <Route path="records/:id" element={<ClinicRecordDetailPage />} />
            </Route>

            {/* System admin only */}
            <Route element={<RequireRole roles={["system_admin"]} />}>
              <Route path="admin/clinics" element={<ClinicsPage />} />
              <Route path="admin/clinics/new" element={<NewClinicPage />} />
              <Route path="admin/clinics/:id" element={<ClinicDetailPage />} />
              <Route
                path="admin/clinics/:id/edit"
                element={<EditClinicPage />}
              />
              <Route path="admin/activity" element={<ActivityPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
