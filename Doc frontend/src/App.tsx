/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';

// Patient Portal Pages
import { PatientDashboard } from './pages/patient/PatientDashboard';
import { DoctorSearch } from './pages/patient/DoctorSearch';
import { DoctorDetail } from './pages/patient/DoctorDetail';
import { AppointmentsPage } from './pages/patient/AppointmentsPage';
import { LiveQueuePage } from './pages/patient/LiveQueuePage';
import { MedicalRecordsPage } from './pages/patient/MedicalRecordsPage';
import { DocumentsPage } from './pages/patient/DocumentsPage';
import { PatientProfilePage } from './pages/patient/PatientProfilePage';

// Doctor Portal Pages
import { DoctorDashboard } from './pages/doctor/DoctorDashboard';
import { DoctorQueuePage } from './pages/doctor/DoctorQueuePage';
import { DoctorConsultationPage } from './pages/doctor/DoctorConsultationPage';
import { DoctorPatientsPage } from './pages/doctor/DoctorPatientsPage';
import { DoctorProfilePage } from './pages/doctor/DoctorProfilePage';

// Staff Portal Pages
import { StaffDashboard } from './pages/staff/StaffDashboard';
import { StaffQueueConsole } from './pages/staff/StaffQueueConsole';
import { StaffWalkInsPage } from './pages/staff/StaffWalkInsPage';
import { StaffAppointmentsPage } from './pages/staff/StaffAppointmentsPage';
import { StaffPatientsPage } from './pages/staff/StaffPatientsPage';

// Admin Portal Pages
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminDoctorsPage } from './pages/admin/AdminDoctorsPage';
import { AdminStaffPage } from './pages/admin/AdminStaffPage';
import { AdminDepartmentsPage } from './pages/admin/AdminDepartmentsPage';
import { AdminAvailabilityPage } from './pages/admin/AdminAvailabilityPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

// Shared Pages
import { NotificationsPage } from './pages/shared/NotificationsPage';

export default function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Patient Portal Routes */}
          <Route path="/patient/dashboard" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientDashboard /></ProtectedRoute>} />
          <Route path="/patient/doctors" element={<ProtectedRoute allowedRoles={['PATIENT']}><DoctorSearch /></ProtectedRoute>} />
          <Route path="/patient/doctors/:id" element={<ProtectedRoute allowedRoles={['PATIENT']}><DoctorDetail /></ProtectedRoute>} />
          <Route path="/patient/appointments" element={<ProtectedRoute allowedRoles={['PATIENT']}><AppointmentsPage /></ProtectedRoute>} />
          <Route path="/patient/queue" element={<ProtectedRoute allowedRoles={['PATIENT']}><LiveQueuePage /></ProtectedRoute>} />
          <Route path="/patient/records" element={<ProtectedRoute allowedRoles={['PATIENT']}><MedicalRecordsPage /></ProtectedRoute>} />
          <Route path="/patient/documents" element={<ProtectedRoute allowedRoles={['PATIENT']}><DocumentsPage /></ProtectedRoute>} />
          <Route path="/patient/profile" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientProfilePage /></ProtectedRoute>} />
          <Route path="/patient/notifications" element={<ProtectedRoute allowedRoles={['PATIENT']}><NotificationsPage /></ProtectedRoute>} />

          {/* Doctor Portal Routes */}
          <Route path="/doctor/dashboard" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorDashboard /></ProtectedRoute>} />
          <Route path="/doctor/queue" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorQueuePage /></ProtectedRoute>} />
          <Route path="/doctor/consultation" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorConsultationPage /></ProtectedRoute>} />
          <Route path="/doctor/patients" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorPatientsPage /></ProtectedRoute>} />
          <Route path="/doctor/notifications" element={<ProtectedRoute allowedRoles={['DOCTOR']}><NotificationsPage /></ProtectedRoute>} />
          <Route path="/doctor/profile" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorProfilePage /></ProtectedRoute>} />

          {/* Staff Portal Routes */}
          <Route path="/staff/dashboard" element={<ProtectedRoute allowedRoles={['STAFF']}><StaffDashboard /></ProtectedRoute>} />
          <Route path="/staff/queue" element={<ProtectedRoute allowedRoles={['STAFF']}><StaffQueueConsole /></ProtectedRoute>} />
          <Route path="/staff/walk-ins" element={<ProtectedRoute allowedRoles={['STAFF']}><StaffWalkInsPage /></ProtectedRoute>} />
          <Route path="/staff/appointments" element={<ProtectedRoute allowedRoles={['STAFF']}><StaffAppointmentsPage /></ProtectedRoute>} />
          <Route path="/staff/patients" element={<ProtectedRoute allowedRoles={['STAFF']}><StaffPatientsPage /></ProtectedRoute>} />
          <Route path="/staff/notifications" element={<ProtectedRoute allowedRoles={['STAFF']}><NotificationsPage /></ProtectedRoute>} />
          <Route path="/staff/profile" element={<ProtectedRoute allowedRoles={['STAFF']}><PatientProfilePage /></ProtectedRoute>} />

          {/* Admin Portal Routes */}
          <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/doctors" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDoctorsPage /></ProtectedRoute>} />
          <Route path="/admin/staff" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminStaffPage /></ProtectedRoute>} />
          <Route path="/admin/departments" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDepartmentsPage /></ProtectedRoute>} />
          <Route path="/admin/availability" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminAvailabilityPage /></ProtectedRoute>} />
          <Route path="/admin/audit" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminAuditLogsPage /></ProtectedRoute>} />
          <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminSettingsPage /></ProtectedRoute>} />
          <Route path="/admin/notifications" element={<ProtectedRoute allowedRoles={['ADMIN']}><NotificationsPage /></ProtectedRoute>} />
          <Route path="/admin/profile" element={<ProtectedRoute allowedRoles={['ADMIN']}><PatientProfilePage /></ProtectedRoute>} />

          {/* Default Fallback */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
