import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { queryClient } from "../lib/queryClient.js";
import { getMe, logout, setHasSession } from "../services/api.js";

const AuthContext = createContext(null);

// The session lives in an httpOnly cookie, so the user comes from /users/me. Builds
// before 0.5.0 kept a token (and earlier ones more keys) in localStorage; a stored
// token is exchanged for the cookie once and then deleted.
const legacySessionKeys = ["userId", "role", "user"];

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);

  // Cached data belongs to whoever was signed in, so drop it when the session changes.
  function setSession(session) {
    queryClient.clear();
    setHasSession(true);
    setCurrentUser(session.user);
  }

  function clearSession() {
    logout().catch((error) => console.error("Failed to end the session", error));
    queryClient.clear();
    setHasSession(false);
    setCurrentUser(null);
  }

  useEffect(() => {
    legacySessionKeys.forEach((key) => localStorage.removeItem(key));
    const legacyToken = localStorage.getItem("token") ?? undefined;

    getMe({ legacyToken })
      .then((user) => {
        setHasSession(true);
        setCurrentUser(user);
      })
      .catch((error) => {
        if (error.response?.status !== 401) {
          console.error("Failed to load current user", error);
        }
        setCurrentUser(null);
      })
      .finally(() => {
        localStorage.removeItem("token");
        setIsLoadingUser(false);
      });
  }, []);

  const value = useMemo(
    () => ({
      clearSession,
      currentUser,
      isLoadingUser,
      setCurrentUser,
      setSession,
    }),
    [currentUser, isLoadingUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
