import { useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import { clearSession, loadSession } from "./api/authApi";
import AuthPage from "./components/AuthPage";
import Dashboard from "./components/Dashboard";
import "./App.css";

const ALLOWED_ADMIN_PATHS = new Set([
  "/admin/dashboard",
  "/admin/employees",
  "/admin/attendance",
  "/admin/schedule",
  "/admin/departments",
  "/admin/reports",
  "/admin/settings",
]);

const ALLOWED_EMPLOYEE_PATHS = new Set([
  "/employee/dashboard",
  "/employee/attendance",
  "/employee/schedule",
  "/employee/reports",
]);

function resolveInitialPath(role) {
  const path = window.location.pathname;
  if (role === "admin") {
    return ALLOWED_ADMIN_PATHS.has(path) ? path : "/admin/dashboard";
  }
  if (role === "employee") {
    return ALLOWED_EMPLOYEE_PATHS.has(path) ? path : "/employee/dashboard";
  }
  return "/";
}

function isAuthorizedPath(path, role) {
  if (role === "admin") return ALLOWED_ADMIN_PATHS.has(path);
  if (role === "employee") return ALLOWED_EMPLOYEE_PATHS.has(path);
  return false;
}

function App() {
  const [initialSession] = useState(loadSession);
  const [authenticatedRole, setAuthenticatedRole] = useState(initialSession?.role ?? null);
  const [currentUser, setCurrentUser] = useState(initialSession?.user ?? null);
  const [currentPath, setCurrentPath] = useState(() =>
    resolveInitialPath(initialSession?.role ?? null),
  );

  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!authenticatedRole) {
      if (window.location.pathname !== "/") {
        window.history.replaceState({}, "", "/");
      }
      return;
    }

    if (!isAuthorizedPath(currentPath, authenticatedRole)) {
      const fallback = authenticatedRole === "admin" ? "/admin/dashboard" : "/employee/dashboard";
      window.history.replaceState({}, "", fallback);
    } else if (window.location.pathname !== currentPath) {
      window.history.replaceState({}, "", currentPath);
    }
  }, [authenticatedRole, currentPath]);

  const navigate = (path) => {
    window.history.pushState({}, "", path);
    setCurrentPath(path);
  };

  const handleAuthenticated = (session, targetPath) => {
    setAuthenticatedRole(session.role);
    setCurrentUser(session.user);
    navigate(targetPath);
  };

  const handleLogout = () => {
    clearSession();
    setAuthenticatedRole(null);
    setCurrentUser(null);
    navigate("/");
  };

  return (
    <MotionConfig reducedMotion="user">
      {authenticatedRole && isAuthorizedPath(currentPath, authenticatedRole) ? (
        <Dashboard
          role={authenticatedRole}
          user={currentUser}
          onLogout={handleLogout}
          onNavigate={navigate}
          currentPath={currentPath}
        />
      ) : (
        <AuthPage onAuthenticated={handleAuthenticated} />
      )}
    </MotionConfig>
  );
}

export default App;
