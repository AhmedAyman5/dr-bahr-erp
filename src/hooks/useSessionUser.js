// The logged-in user (services/session.js), re-rendering the component when the stored user changes
// (GET /auth/me on load, or the user editing their own account on the Users page).
//
// Usage:
//   const user = useSessionUser();   // null when logged out
//   hasPermission(user, "users.manage")
// Cheap enough for every link button: getUser() returns the same object until the stored user changes.
import { useSyncExternalStore } from "react";
import { getUser, onSessionUserChange } from "../services/session";

function useSessionUser() {
  return useSyncExternalStore(onSessionUserChange, getUser);
}

export default useSessionUser;
