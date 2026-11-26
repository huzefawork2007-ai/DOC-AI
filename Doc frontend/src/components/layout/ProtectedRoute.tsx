import React from 'react';
import { Navigate, Link } from 'react-router-dom';
import { AuthService } from '../../services/authService';
import { UserRole } from '../../types';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, children }) => {
  const currentUser = AuthService.getCurrentUser();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  const normalizedUserRole = currentUser.role.toUpperCase();
  const normalizedAllowedRoles = allowedRoles.map((r) => r.toUpperCase());

  if (!normalizedAllowedRoles.includes(normalizedUserRole)) {
    const dashboardPath = `/${currentUser.role.toLowerCase()}/dashboard`;
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-error-container text-on-error-container rounded-full flex items-center justify-center mb-4">
          <span className="material-symbols-outlined text-3xl">lock</span>
        </div>
        <h1 className="text-2xl font-bold text-on-surface mb-2">Unauthorized Access</h1>
        <p className="text-sm text-on-surface-variant max-w-md mb-6">
          Your current account role (<strong className="capitalize">{currentUser.role}</strong>) does not have permission to view this section.
        </p>
        <Link
          to={dashboardPath}
          className="px-6 py-2.5 bg-primary text-on-primary font-bold text-xs rounded-lg hover:bg-primary-container transition-colors shadow-sm inline-flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-base">dashboard</span>
          Return to My Dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
};
