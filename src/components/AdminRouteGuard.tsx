import React from 'react';
import { Navigate } from 'react-router-dom';

interface Props {
  isAuthenticated: boolean;
  roleChecked: boolean;
  userRole: 'student' | 'admin' | 'guest';
  children: React.ReactNode;
}

/**
 * Centralized fail-closed authorization guard for all administrative routes.
 * - Unverified role: renders nothing (never flashes admin content).
 * - Unauthenticated or student: immediately redirects to '/'.
 * - Only verified backend-authorized admin UUID may mount children.
 */
export const AdminRouteGuard: React.FC<Props> = ({
  isAuthenticated,
  roleChecked,
  userRole,
  children,
}) => {
  if (!roleChecked) {
    return null;
  }
  if (!isAuthenticated || userRole !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};
