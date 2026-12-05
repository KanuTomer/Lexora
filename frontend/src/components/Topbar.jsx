import { useEffect, useRef, useState } from "react";
import { LogOut, Menu, Search, Upload, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Avatar from "./Avatar.jsx";
import NotificationsMenu from "./NotificationsMenu.jsx";
import ThemeSwitcher from "./ThemeSwitcher.jsx";
import Button, { IconButton } from "./ui/Button.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function Topbar({ onMenuClick }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const menuRef = useRef(null);
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { clearSession, currentUser } = useAuth();

  // Mirror the URL's query into the box whenever a search page loads or its q changes.
  const searchKey = location.pathname === "/search" ? searchParams.get("q") ?? "" : null;
  const [syncedSearchKey, setSyncedSearchKey] = useState(null);
  if (searchKey !== syncedSearchKey) {
    setSyncedSearchKey(searchKey);
    if (searchKey !== null) {
      setSearchValue(searchKey);
    }
  }

  useEffect(() => {
    const term = searchValue.trim();
    const isOnSearchPage = location.pathname === "/search";
    if (!term || (isOnSearchPage && searchParams.get("q") === term)) {
      return undefined;
    }

    // While typing on the results page, replace the entry instead of pushing one per
    // keystroke, so Back leaves search rather than stepping through partial queries.
    const timeoutId = window.setTimeout(() => {
      navigate(`/search?q=${encodeURIComponent(term)}`, { replace: isOnSearchPage });
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [location.pathname, navigate, searchParams, searchValue]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (!menuRef.current?.contains(event.target)) {
        setIsMenuOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") setIsMenuOpen(false);
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function handleLogout() {
    clearSession();
    setIsMenuOpen(false);
    navigate("/login");
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    const term = searchValue.trim();

    if (term) {
      navigate(`/search?q=${encodeURIComponent(term)}`);
    }
  }

  const searchForm = (
    <form className="relative flex w-full items-center" role="search" onSubmit={handleSearchSubmit}>
      <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted" aria-hidden="true" />
      <input
        className="h-10 w-full rounded-full border border-line bg-surface pl-9 pr-4 text-sm outline-none transition-colors placeholder:text-muted focus:border-brand-500 focus:bg-canvas focus:ring-2 focus:ring-brand-500/20"
        placeholder="Search files, subject codes or contributors"
        type="search"
        aria-label="Search"
        value={searchValue}
        onChange={(event) => setSearchValue(event.target.value)}
      />
    </form>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-3 sm:px-4">
        <IconButton className="md:hidden" label="Open menu" onClick={onMenuClick}>
          <Menu className="h-5 w-5" aria-hidden="true" />
        </IconButton>
        <Link to="/dashboard" className="flex shrink-0 items-center md:w-56" aria-label="Lexora dashboard">
          <img className="h-6 dark:invert" src="/lexora.svg" alt="Lexora" />
        </Link>

        <div className="hidden max-w-xl flex-1 md:block">{searchForm}</div>

        <div className="ml-auto flex items-center gap-2">
          <Button to="/upload" size="sm" className="h-9" aria-label="Upload a file">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Upload</span>
          </Button>
          <NotificationsMenu />
          <div ref={menuRef} className="relative">
            <button
              className="inline-flex h-9 w-9 items-center justify-center rounded-full ring-1 ring-line transition hover:ring-brand-300"
              type="button"
              aria-label="Open profile menu"
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              onClick={() => setIsMenuOpen((open) => !open)}
            >
              <Avatar user={currentUser} size="sm" />
            </button>
            {isMenuOpen ? (
              <div className="absolute right-0 top-11 z-40 w-64 overflow-hidden rounded-xl border border-line bg-canvas py-1 text-sm shadow-pop" role="menu">
                <div className="border-b border-line px-3 py-2.5">
                  <p className="truncate font-medium text-ink">{currentUser?.name || currentUser?.username}</p>
                  {currentUser?.email ? <p className="truncate text-xs text-muted">{currentUser.email}</p> : null}
                </div>
                <div className="border-b border-line px-3 py-2.5">
                  <p className="mb-1.5 text-xs font-medium text-muted">Theme</p>
                  <ThemeSwitcher className="flex w-full" />
                </div>
                <Link
                  className="flex items-center gap-2 px-3 py-2 text-ink hover:bg-surface"
                  to="/profile"
                  role="menuitem"
                  onClick={() => setIsMenuOpen(false)}
                >
                  <UserRound className="h-4 w-4 text-muted" aria-hidden="true" />
                  Profile
                </Link>
                <button
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-600 hover:bg-red-50 dark:text-red-400"
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Log out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="px-3 pb-3 md:hidden">{searchForm}</div>
    </header>
  );
}
