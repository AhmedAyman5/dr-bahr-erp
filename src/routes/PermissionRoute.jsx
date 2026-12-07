// Shows the page only when the logged-in user has the permission it needs (see pagePermissions.js);
// otherwise the "no permission" state, inside the layout (Sidebar + Header stay). A refused page is never
// rendered, so its code is not downloaded and it calls no API.
// Used in AppRoutes.jsx as a layout route around every page of the MainLayout group.
// The check runs on every render, so it always uses the current URL and the current session user.
import { Outlet, useLocation } from "react-router-dom";
import useSessionUser from "../hooks/useSessionUser";
import NoPermission from "../pages/NoPermission/NoPermission";
import { canOpenPage } from "./pagePermissions";

function PermissionRoute() {
  const { pathname } = useLocation();
  const user = useSessionUser();

  if (!canOpenPage(user, pathname)) {
    return <NoPermission />;
  }

  return <Outlet />;
}

export default PermissionRoute;
