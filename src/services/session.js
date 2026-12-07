// The ONLY file that reads/writes the session in localStorage (and the "session expired" note in sessionStorage).
// user = { id, username, branchId, role: { id, name, isSuperAdmin }, permissions: [...] }
// (the login answer, refreshed by GET /auth/me on every full page load: routes/ProtectedRoute.jsx).

const TOKEN_KEY = "drbahr_token";
const USER_KEY = "drbahr_user";
const EXPIRED_KEY = "drbahr_session_expired";
const USER_CHANGED_EVENT = "drbahr:user-changed";

// true once the stored user came from the server during THIS page load (the login, or GET /auth/me).
// A full reload starts again at false, so the permissions are read from the server again.
let checkedThisLoad = false;

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  checkedThisLoad = true;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

// The parsed user is kept while the stored text stays the same: every caller gets the SAME object (cheap for the
// many link buttons that check a permission, and a stable value for useSessionUser). Never mutate it.
let cachedText = null;
let cachedUser = null;

export function getUser() {
  const saved = localStorage.getItem(USER_KEY);
  if (!saved) return null;
  if (saved === cachedText) return cachedUser;

  try {
    cachedUser = JSON.parse(saved);
  } catch {
    cachedUser = null;
  }
  cachedText = saved;
  return cachedUser;
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  checkedThisLoad = false;
}

export function isLoggedIn() {
  return Boolean(getToken());
}

export function isSessionChecked() {
  return checkedThisLoad;
}

// The whole user from GET /auth/me: stored, marked as checked, and every listener told (useSessionUser).
export function replaceSessionUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  checkedThisLoad = true;
  window.dispatchEvent(new Event(USER_CHANGED_EVENT));
}

// When the logged-in user edits their own account (Users page), the stored user is updated
// and every listener (useSessionUser) is told to read it again.
// changes = e.g. { username: "new.name" }. The token stays the same.
export function updateSessionUser(changes) {
  const user = getUser();
  if (!user) return;
  localStorage.setItem(USER_KEY, JSON.stringify({ ...user, ...changes }));
  window.dispatchEvent(new Event(USER_CHANGED_EVENT));
}

// Calls `callback` every time the stored user changes. Returns a function that stops listening
// (so it can be returned directly from a useEffect).
export function onSessionUserChange(callback) {
  window.addEventListener(USER_CHANGED_EVENT, callback);
  return () => window.removeEventListener(USER_CHANGED_EVENT, callback);
}

// ---- "انتهت الجلسة" on the login page ----
// services/api.js marks it on a 401; the login page takes it once (read + remove), so a reload does not show it again.
export function markSessionExpired() {
  sessionStorage.setItem(EXPIRED_KEY, "1");
}

export function takeSessionExpired() {
  const expired = sessionStorage.getItem(EXPIRED_KEY) === "1";
  sessionStorage.removeItem(EXPIRED_KEY);
  return expired;
}
