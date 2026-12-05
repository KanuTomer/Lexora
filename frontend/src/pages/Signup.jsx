import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import GoogleSignIn from "../components/GoogleSignIn.jsx";
import Button from "../components/ui/Button.jsx";
import { Alert, Field, inputClass } from "../components/ui/Field.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { signup } from "../services/api.js";

const usernamePattern = /^[a-z0-9._]+$/;

export default function Signup() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const normalizedUsername = username.trim().toLowerCase();
    if (!usernamePattern.test(normalizedUsername) || normalizedUsername.length < 3 || normalizedUsername.length > 30) {
      setError("Username must be 3 to 30 characters and use only letters, numbers, dots, and underscores.");
      return;
    }

    try {
      setIsSubmitting(true);
      const session = await signup({ username: normalizedUsername, email, password });
      setSession(session);
      navigate("/signup/details", { replace: true });
    } catch (signupError) {
      console.error("Signup failed", signupError);
      setError(signupError.response?.data?.message ?? "Signup failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      step="Step 1 of 2"
      title="Create your account"
      description="Next you'll pick your college and programme, which decide the subjects you see."
      footer={
        <>
          Already have an account?{" "}
          <Link className="font-medium text-brand-700 hover:underline" to="/login">
            Log in
          </Link>
        </>
      }
    >
      <GoogleSignIn text="signup_with" />
      <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
        {error ? <Alert>{error}</Alert> : null}
        <Field
          label="Username"
          htmlFor="username"
          hint="Shown on your uploads. 3–30 characters: letters, numbers, dots and underscores."
        >
          <input
            id="username"
            className={inputClass}
            autoComplete="username"
            autoCapitalize="none"
            placeholder="riya.sharma"
            required
            value={username}
            onChange={(event) => setUsername(event.target.value.toLowerCase())}
          />
        </Field>
        <Field label="Email" htmlFor="email">
          <input id="email" className={inputClass} type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password">
          <input
            id="password"
            className={inputClass}
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Creating account…" : "Continue"}
        </Button>
      </form>
    </AuthShell>
  );
}
