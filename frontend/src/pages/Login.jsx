import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import GoogleSignIn from "../components/GoogleSignIn.jsx";
import Button from "../components/ui/Button.jsx";
import { Alert, Field, inputClass } from "../components/ui/Field.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { loginTarget } from "../lib/loginTarget.js";
import { login } from "../services/api.js";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get("expired") === "1";
  const { setSession } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      setIsSubmitting(true);
      const session = await login({ username: username.trim().toLowerCase(), password });
      setSession(session);
      navigate(loginTarget(session.user, location, searchParams), { replace: true });
    } catch (loginError) {
      console.error("Login failed", loginError);
      setError(loginError.response?.data?.message ?? "Login failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      description="Log in to your Lexora account."
      footer={
        <>
          New to Lexora?{" "}
          <Link className="font-medium text-brand-700 hover:underline" to="/signup">
            Create an account
          </Link>
        </>
      }
    >
      {sessionExpired && !error ? <Alert tone="warning" className="mb-4">Your session has expired. Please log in again.</Alert> : null}
      <GoogleSignIn />
      <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
        {error ? <Alert>{error}</Alert> : null}
        <Field label="Username" htmlFor="username">
          <input
            id="username"
            className={inputClass}
            autoComplete="username"
            autoCapitalize="none"
            required
            value={username}
            onChange={(event) => setUsername(event.target.value.toLowerCase())}
          />
        </Field>
        <Field
          label={
            <span className="flex items-center justify-between">
              Password
              <Link className="text-xs font-medium text-brand-700 hover:underline" to="/forgot-password">
                Forgot password?
              </Link>
            </span>
          }
          htmlFor="password"
        >
          <input
            id="password"
            className={inputClass}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </AuthShell>
  );
}
