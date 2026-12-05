import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AuthShell from "../components/AuthShell.jsx";
import Button from "../components/ui/Button.jsx";
import { Alert, Field, inputClass } from "../components/ui/Field.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { requestPasswordReset, resetPassword, verifyEmail } from "../services/api.js";

const MIN_PASSWORD_LENGTH = 8;

function errorMessage(error, fallback) {
  return error?.response?.data?.message ?? fallback;
}

const backToLogin = (
  <Link className="font-medium text-brand-700 hover:underline" to="/login">
    Back to log in
  </Link>
);

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const request = useMutation({ mutationFn: () => requestPasswordReset(email.trim()) });

  function handleSubmit(event) {
    event.preventDefault();
    request.mutate();
  }

  return (
    <AuthShell title="Reset your password" description="Enter the email address on your account and we'll send you a link to choose a new password." footer={backToLogin}>
      {request.isSuccess ? (
        <Alert tone="success">If that email has an account, a reset link is on its way. It works for one hour.</Alert>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit}>
          {request.isError ? <Alert>{errorMessage(request.error, "Could not send the reset link")}</Alert> : null}
          <Field label="Email" htmlFor="email">
            <input
              id="email"
              className={inputClass}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Button type="submit" className="w-full" disabled={request.isPending || !email.trim()}>
            {request.isPending ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const reset = useMutation({ mutationFn: () => resetPassword(token, password) });
  const mismatch = confirmation.length > 0 && confirmation !== password;

  function handleSubmit(event) {
    event.preventDefault();
    if (!mismatch) reset.mutate();
  }

  if (!token) {
    return (
      <AuthShell title="Reset your password" footer={backToLogin}>
        <Alert>This reset link is incomplete. Open the link from the email again, or ask for a new one.</Alert>
        <Button to="/forgot-password" variant="secondary" className="mt-4 w-full">
          Send a new link
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" description={`Use at least ${MIN_PASSWORD_LENGTH} characters.`} footer={backToLogin}>
      {reset.isSuccess ? (
        <div className="space-y-4">
          <Alert tone="success">Your password has been changed. Log in with the new one.</Alert>
          <Button to="/login" className="w-full">
            Log in
          </Button>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit}>
          {reset.isError ? <Alert>{errorMessage(reset.error, "Could not reset the password")}</Alert> : null}
          <Field label="New password" htmlFor="password">
            <input
              id="password"
              className={inputClass}
              type="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
          <Field label="Confirm new password" htmlFor="confirmation" error={mismatch ? "The passwords don't match" : undefined}>
            <input
              id="confirmation"
              className={inputClass}
              type="password"
              autoComplete="new-password"
              required
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </Field>
          <Button type="submit" className="w-full" disabled={reset.isPending || password.length < MIN_PASSWORD_LENGTH || mismatch || !confirmation}>
            {reset.isPending ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { currentUser, setCurrentUser } = useAuth();
  const verify = useMutation({
    mutationFn: () => verifyEmail(token),
    onSuccess: () => {
      if (currentUser) setCurrentUser({ ...currentUser, emailVerifiedAt: new Date().toISOString() });
    },
  });
  const { mutate } = verify;
  // Strict mode runs effects twice in development; the token is single-use.
  const started = useRef(false);

  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      mutate();
    }
  }, [token, mutate]);

  const next = currentUser ? (
    <Button to="/dashboard" className="w-full">
      Go to my dashboard
    </Button>
  ) : (
    <Button to="/login" className="w-full">
      Log in
    </Button>
  );

  return (
    <AuthShell title="Verify your email" footer={currentUser ? null : backToLogin}>
      <div className="space-y-4">
        {!token ? <Alert>This verification link is incomplete. Open the link from the email again.</Alert> : null}
        {verify.isPending ? <Alert tone="info">Checking your link…</Alert> : null}
        {verify.isSuccess ? <Alert tone="success">Thanks, your email address is verified. You can upload files now.</Alert> : null}
        {verify.isError ? (
          <Alert>{errorMessage(verify.error, "Could not verify your email")}. You can ask for a new link from the banner after logging in.</Alert>
        ) : null}
        {!verify.isPending ? next : null}
      </div>
    </AuthShell>
  );
}
