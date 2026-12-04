import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar.jsx";
import Topbar from "../components/Topbar.jsx";
import { AcademicProvider } from "../context/AcademicContext.jsx";

export default function AppLayout() {
  const [isNavOpen, setIsNavOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer whenever the user navigates.
  useEffect(() => {
    setIsNavOpen(false);
  }, [location.pathname]);

  return (
    <AcademicProvider>
      <div className="min-h-screen bg-surface text-ink">
        <Topbar onMenuClick={() => setIsNavOpen(true)} />
        <div className="flex">
          <Sidebar isOpen={isNavOpen} onClose={() => setIsNavOpen(false)} />
          <main className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </AcademicProvider>
  );
}
