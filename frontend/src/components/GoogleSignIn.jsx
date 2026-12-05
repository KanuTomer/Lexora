import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Alert } from "./ui/Field.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { loginTarget } from "../lib/loginTarget.js";
import { googleSignIn } from "../services/api.js";

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
let scriptPromise = null;

// Google Identity Services is loaded once, on the first page that shows the button.
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load Google sign-in"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

// Google renders its own button inside the container. It hands back an ID token
// ("credential"), which the API verifies before starting the usual session.
function GoogleButton({ text, onCredential }) {
  const containerRef = useRef(null);
  const callbackRef = useRef(onCredential);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    callbackRef.current = onCredential;
  });

  useEffect(() => {
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        const container = containerRef.current;
        if (cancelled || !container) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => callbackRef.current(response.credential),
        });
        window.google.accounts.id.renderButton(container, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "rectangular",
          text,
          width: Math.min(400, Math.max(200, container.offsetWidth)),
        });
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [text]);

  if (loadFailed) {
    return <p className="text-center text-sm text-muted">Google sign-in couldn&apos;t load. Check your connection, or use your username and password.</p>;
  }
  return <div ref={containerRef} className="flex min-h-10 w-full justify-center" />;
}

// "Continue with Google" plus an "or" divider, shown above the username form on the
// login and signup pages. Renders nothing when no Google client ID is configured.
export default function GoogleSignIn({ text = "continue_with" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { setSession } = useAuth();
  const [error, setError] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);

  async function handleCredential(credential) {
    setError("");
    setIsSigningIn(true);
    try {
      const session = await googleSignIn(credential);
      setSession(session);
      // New accounts still need a college and programme before the dashboard makes sense.
      navigate(session.isNewUser ? "/signup/details" : loginTarget(session.user, location, searchParams), { replace: true });
    } catch (signInError) {
      console.error("Google sign-in failed", signInError);
      setError(signInError.response?.data?.message ?? "Google sign-in failed. Please try again.");
    } finally {
      setIsSigningIn(false);
    }
  }

  if (!clientId) return null;

  return (
    <div className="space-y-4">
      {error ? <Alert>{error}</Alert> : null}
      <GoogleButton text={text} onCredential={handleCredential} />
      {isSigningIn ? (
        <p className="text-center text-sm text-muted" role="status">
          Signing in with Google…
        </p>
      ) : null}
      <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
