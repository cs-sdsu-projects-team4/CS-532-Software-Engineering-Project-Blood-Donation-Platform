import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./useAuth";
import type { Role } from "../types/auth";

/**
 * Route guard that only renders for the given roles. Anyone else (including a
 * user who deep-linked or was redirected here after login) is sent to the
 * dashboard, so the backend's RBAC is never the first line of defense in the UI.
 */
export default function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
