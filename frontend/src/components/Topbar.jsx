import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, LogOut, Menu, Search, Upload, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Avatar from "./Avatar.jsx";
import Highlight from "./Highlight.jsx";
import NotificationsMenu from "./NotificationsMenu.jsx";
import ThemeSwitcher from "./ThemeSwitcher.jsx";
import Button, { IconButton } from "./ui/Button.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { searchFiles } from "../services/api.js";

const SUGGESTION_COUNT = 5;

export default function Topbar({ onMenuClick }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [isSuggestOpen, setIsSuggestOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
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

  const isOnSearchPage = location.pathname === "/search";

  useEffect(() => {
    const term = searchValue.trim();
    const timeoutId = window.setTimeout(() => {
      setDebouncedTerm(term);
      // On the results page the list follows the box. The entry is replaced rather
      // than pushed, so Back leaves search instead of stepping through partial queries.
      if (isOnSearchPage && term && searchParams.get("q") !== term) {
        navigate(`/search?q=${encodeURIComponent(term)}`, { replace: true });
      }
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [isOnSearchPage, navigate, searchParams, searchValue]);

  // Elsewhere, typing shows the top few matches under the box instead of leaving the page.
  const showSuggestions = isSuggestOpen && !isOnSearchPage && debouncedTerm.length >= 2;
  const suggestionsQuery = useQuery({
    queryKey: ["search", "suggestions", debouncedTerm],
    queryFn: ({ signal }) => searchFiles({ q: debouncedTerm, limit: SUGGESTION_COUNT }, { signal }),
    enabled: showSuggestions,
    staleTime: 30_000,
  });
  const suggestions = showSuggestions ? (suggestionsQuery.data?.data ?? []) : [];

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

  function closeSuggestions() {
    setIsSuggestOpen(false);
    setActiveIndex(-1);
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    const term = searchValue.trim();
    const active = suggestions[activeIndex];
    closeSuggestions();

    if (active) {
      navigate(`/files/${active.id}`);
    } else if (term) {
      navigate(`/search?q=${encodeURIComponent(term)}`);
    }
  }

  function handleSearchKeyDown(event) {
    if (event.key === "Escape") {
      closeSuggestions();
    } else if (event.key === "ArrowDown" && suggestions.length > 0) {
      event.preventDefault();
      setIsSuggestOpen(true);
      setActiveIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp" && suggestions.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    }
  }

  // Rendered twice (header on desktop, below it on phones), so ids take a suffix.
  const renderSearchForm = (idSuffix) => {
    const listId = `search-suggestions-${idSuffix}`;
    return (
      <form
        className="relative flex w-full items-center"
        role="search"
        onSubmit={handleSearchSubmit}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) closeSuggestions();
        }}
      >
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted" aria-hidden="true" />
        <input
          className="h-10 w-full rounded-full border border-line bg-surface pl-9 pr-4 text-sm outline-none transition-colors placeholder:text-muted focus:border-brand-500 focus:bg-canvas focus:ring-2 focus:ring-brand-500/20"
          placeholder="Search files, subject codes or contributors"
          type="search"
          aria-label="Search"
          role="combobox"
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={suggestions.length > 0}
          aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          value={searchValue}
          onChange={(event) => {
            setSearchValue(event.target.value);
            setIsSuggestOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setIsSuggestOpen(true)}
          onKeyDown={handleSearchKeyDown}
        />
        {showSuggestions && (suggestions.length > 0 || suggestionsQuery.isSuccess) ? (
          // mousedown would blur the input before the click lands, so keep focus there.
          <div
            className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-xl border border-line bg-canvas text-sm shadow-pop"
            onMouseDown={(event) => event.preventDefault()}
          >
            {suggestions.length > 0 ? (
              <ul id={listId} role="listbox" aria-label="Suggestions">
                {suggestions.map((file, index) => (
                  <li key={file.id} id={`${listId}-${index}`} role="option" aria-selected={index === activeIndex}>
                    <Link
                      className={`flex items-baseline gap-2 px-3 py-2 hover:bg-surface ${index === activeIndex ? "bg-surface" : ""}`}
                      to={`/files/${file.id}`}
                      tabIndex={-1}
                      onClick={closeSuggestions}
                    >
                      <span className="min-w-0 flex-1 truncate text-ink">
                        <Highlight text={file.title} query={debouncedTerm} />
                      </span>
                      {file.subject?.subjectCode ? <span className="shrink-0 font-mono text-xs text-muted">{file.subject.subjectCode}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-3 py-2 text-muted">No files match “{debouncedTerm}”.</p>
            )}
            <button
              className="flex w-full items-center gap-2 border-t border-line px-3 py-2 text-left font-medium text-brand-700 hover:bg-surface"
              type="button"
              tabIndex={-1}
              onClick={() => {
                closeSuggestions();
                navigate(`/search?q=${encodeURIComponent(debouncedTerm)}`);
              }}
            >
              See all results for “{debouncedTerm}”
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </form>
    );
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-3 sm:px-4">
        <IconButton className="md:hidden" label="Open menu" onClick={onMenuClick}>
          <Menu className="h-5 w-5" aria-hidden="true" />
        </IconButton>
        <Link to="/dashboard" className="flex shrink-0 items-center md:w-56" aria-label="Lexora dashboard">
          <img className="h-6 dark:invert" src="/lexora.svg" alt="Lexora" />
        </Link>

        <div className="hidden max-w-xl flex-1 md:block">{renderSearchForm("desktop")}</div>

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
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-700 hover:bg-red-50 dark:text-red-400"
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
      <div className="px-3 pb-3 md:hidden">{renderSearchForm("mobile")}</div>
    </header>
  );
}
