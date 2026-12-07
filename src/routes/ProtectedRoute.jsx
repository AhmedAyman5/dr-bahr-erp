// Shows its children only when the user is logged in; otherwise goes to /login.
//
// On a full page load (refresh, a typed URL) the stored user may be old: the role or its permissions may have
// changed since the login, or it may be in the old format (role = "SUPERADMIN"). So GET /auth/me runs FIRST
// (SessionCheck: a full-screen LoadingState meanwhile) and replaces the stored user; only then the layout,
// the Sidebar and the page render, with the right menu from the start. Right after the login it is not needed
// (the login answer is fresh). A 401 is handled by services/api.js (back to /login with "انتهت الجلسة").
import { useState } from "react";
import { Navigate } from "react-router-dom";
import ErrorState from "../components/ui/ErrorState";
import LoadingState from "../components/ui/LoadingState";
import useLoadData from "../hooks/useLoadData";
import { getMe } from "../services/authApi";
import { isLoggedIn, isSessionChecked, replaceSessionUser } from "../services/session";

async function loadSessionUser() {
  const user = await getMe();
  replaceSessionUser(user);
  return user;
}

function FullScreen({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

function SessionCheck({ children }) {
  const { loading, error, reload } = useLoadData(loadSessionUser);

  // After a 401 the session is already cleared and the browser is going to /login: keep the spinner.
  if (loading || !isLoggedIn()) {
    return (
      <FullScreen>
        <LoadingState />
      </FullScreen>
    );
  }

  if (error) {
    return (
      <FullScreen>
        <ErrorState message={error} onRetry={reload} />
      </FullScreen>
    );
  }

  return children;
}

function ProtectedRoute({ children }) {
  // Read once: this guard keeps the same shape for its whole life, so the layout is never mounted twice.
  const [checked] = useState(isSessionChecked);

  if (!isLoggedIn()) {
    return <Navigate to="/login" replace />;
  }

  if (!checked) {
    return <SessionCheck>{children}</SessionCheck>;
  }

  return children;
}

export default ProtectedRoute;
