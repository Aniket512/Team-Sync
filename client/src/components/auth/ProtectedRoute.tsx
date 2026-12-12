import { Navigate, useLocation } from "react-router-dom";
import { isUserLoggedIn } from "../../configs/auth";

/** Redirects unauthenticated users to /login. */
export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();

  if (!isUserLoggedIn()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
};
