import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { queryClient } from "../lib/queryClient.js";
import { getMe } from "../services/api.js";

const AuthContext = createContext(null);

// Only the token is persisted; the user comes from /users/me. Older builds also stored
// these keys, so clear them when they are found.
const legacySessionKeys = ["userId", "role", "user"];

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoadingUser, setIsLoadingUser] = useState(Boolean(localStorage.getItem("token")));

  async function loadCurrentUser() {
    if (!localStorage.getItem("token")) {
      setCurrentUser(null);
      setIsLoadingUser(false);
      return null;
    }

    try {
      setIsLoadingUser(true);
      const user = await getMe();
      setCurrentUser(user);
      return user;
    } catch (error) {
      console.error("Failed to load current user", error);
      localStorage.removeItem("token");
      setCurrentUser(null);
      return null;
    } finally {
      setIsLoadingUser(false);
    }
  }

  // Cached data belongs to whoever was signed in, so drop it when the session changes.
  function setSession(session) {
    queryClient.clear();
    localStorage.setItem("token", session.token);
    setCurrentUser(session.user);
  }

  function clearSession() {
    queryClient.clear();
    localStorage.removeItem("token");
    setCurrentUser(null);
  }

  useEffect(() => {
    legacySessionKeys.forEach((key) => localStorage.removeItem(key));
    loadCurrentUser();
  }, []);

  const value = useMemo(
    () => ({
      clearSession,
      currentUser,
      isLoadingUser,
      loadCurrentUser,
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
