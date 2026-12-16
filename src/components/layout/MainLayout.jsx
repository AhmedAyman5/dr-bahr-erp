// The shell of every protected page: Sidebar (right, RTL) + Header (top) + page content.
// The layout fills the screen (h-screen). Only <main> scrolls, so the Sidebar and
// Header stay fixed and mounted while the routes change inside <Outlet />.
// Pages are loaded on demand (AppRoutes: lazy): while a page's code downloads, <main> shows LoadingState.
// The page gradient behind everything is the body's (index.css, the theme's page → page-end).
// Print (the Week 6 reports: window.print()): Sidebar + Header are hidden and nothing clips or scrolls, so the whole
// page content prints over as many sheets as it needs.
import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import LoadingState from "../ui/LoadingState";
import Header from "./Header";
import Sidebar from "./Sidebar";

function MainLayout() {
  return (
    <div className="flex h-screen overflow-hidden print:block print:h-auto print:overflow-visible print:bg-white">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col print:block print:h-auto">
        <Header />

        <main className="flex-1 overflow-y-auto p-4 lg:p-6 print:overflow-visible print:p-0">
          <Suspense fallback={<LoadingState />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
