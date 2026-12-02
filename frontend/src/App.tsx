import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Navbar } from "./components/layout/Navbar";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import { ToastStack } from "./components/ui/ToastStack";
import { LandingPage } from "./pages/LandingPage";
import { DiscoverPage } from "./pages/DiscoverPage";
import { EventDetailPage } from "./pages/EventDetailPage";
import { HackathonsPage } from "./pages/HackathonsPage";
import { GalleryPage } from "./pages/GalleryPage";
import { VerifyCertificatePage } from "./pages/VerifyCertificatePage";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import { DashboardOverview } from "./pages/dashboard/DashboardOverview";
import { StudentRegistrationsPage } from "./pages/dashboard/StudentRegistrationsPage";
import { TeamsPage } from "./pages/dashboard/TeamsPage";
import { CertificatesPage } from "./pages/dashboard/CertificatesPage";
import { OrganizerStudioPage } from "./pages/dashboard/OrganizerStudioPage";
import { JudgingPage } from "./pages/dashboard/JudgingPage";
import { AdminConsolePage } from "./pages/dashboard/AdminConsolePage";
import type { UserRole } from "./types";

function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: UserRole[];
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16">
        <div className="glass-card h-64 animate-pulse bg-white/5" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function DashboardRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: UserRole[];
}) {
  return (
    <ProtectedRoute roles={roles}>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-canvas text-slate-100">
          <Navbar />
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/events/:id" element={<EventDetailPage />} />
              <Route path="/hackathons" element={<HackathonsPage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/verify" element={<VerifyCertificatePage />} />
              <Route path="/verify/:uid" element={<VerifyCertificatePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route
                path="/dashboard"
                element={
                  <DashboardRoute>
                    <DashboardOverview />
                  </DashboardRoute>
                }
              />
              <Route
                path="/dashboard/registrations"
                element={
                  <DashboardRoute>
                    <StudentRegistrationsPage />
                  </DashboardRoute>
                }
              />
              <Route
                path="/dashboard/teams"
                element={
                  <DashboardRoute>
                    <TeamsPage />
                  </DashboardRoute>
                }
              />
              <Route
                path="/dashboard/certificates"
                element={
                  <DashboardRoute>
                    <CertificatesPage />
                  </DashboardRoute>
                }
              />
              <Route
                path="/dashboard/organizer"
                element={
                  <DashboardRoute roles={["organizer", "college_admin", "super_admin"]}>
                    <OrganizerStudioPage />
                  </DashboardRoute>
                }
              />
              <Route
                path="/dashboard/judging"
                element={
                  <DashboardRoute roles={["teacher", "organizer", "college_admin", "super_admin"]}>
                    <JudgingPage />
                  </DashboardRoute>
                }
              />
              <Route
                path="/dashboard/admin"
                element={
                  <DashboardRoute roles={["college_admin", "super_admin"]}>
                    <AdminConsolePage />
                  </DashboardRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>

          <footer className="border-t border-white/10 py-8 mt-16 bg-surface/50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-400">
              <p>
                <span className="font-bold text-white">CAMPUSX</span> • Sapthagiri NPS University Event &amp; Hackathon Platform
              </p>
              <p>Bengaluru • CS • AI/ML • ISE • ECE • Design</p>
            </div>
          </footer>

          <ToastStack />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
