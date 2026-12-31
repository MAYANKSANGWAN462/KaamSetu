// Purpose: Protects routes by authentication and user action capabilities.
// frontend/src/routes/ProtectedRoute.jsx
// Route guard that checks authentication and user roles

import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Page from "../components/common/Page";

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <Page width="md" center>
        <div className="mx-auto animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500"></div>
      </Page>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles?.length) {
    const canAccess = allowedRoles.some((role) => {
      if (role === "worker") return user?.activeMode === "worker";
      if (role === "hirer") return user?.activeMode === "hirer";
      return user?.role === role;
    });

    if (!canAccess) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  // If children is a function, call it with user data
  if (typeof children === "function") {
    return children({ user });
  }

  return children || <Outlet />;
};

export default ProtectedRoute;
