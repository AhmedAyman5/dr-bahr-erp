// The logged-in user (services/session.js), re-rendering the component when the stored user changes
// (GET /auth/me on load, or the user editing their own account on the Users page).
//
// Usage:
//   const user = useSessionUser();   // null when logged out
//   hasPermission(user, "users.manage")
import { useEffect, useState } from "react";
import { getUser, onSessionUserChange } from "../services/session";

function useSessionUser() {
  const [user, setUser] = useState(getUser);

  // Read the stored user again whenever it changes.
  useEffect(() => onSessionUserChange(() => setUser(getUser())), []);

  return user;
}

export default useSessionUser;
