import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import EmailVerificationBanner from "../components/EmailVerificationBanner.jsx";
import Sidebar from "../components/Sidebar.jsx";
import Topbar from "../components/Topbar.jsx";
import { AcademicProvider } from "../context/AcademicContext.jsx";

export default function AppLayout() {
  const [isNavOpen, setIsNavOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer whenever the user navigates (adjusting state during render
  // instead of in an effect avoids an extra render pass).
  const [navPath, setNavPath] = useState(location.pathname);
  if (navPath !== location.pathname) {
    setNavPath(location.pathname);
    setIsNavOpen(false);
  }

  return (
    <AcademicProvider>
      <div className="min-h-screen bg-surface text-ink">
        <Topbar onMenuClick={() => setIsNavOpen(true)} />
        <div className="flex">
          <Sidebar isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />
          <main className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
              <EmailVerificationBanner />
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </AcademicProvider>
  );
}
