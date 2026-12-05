import { useMutation } from "@tanstack/react-query";
import { MailCheck } from "lucide-react";
import Button from "./ui/Button.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { resendVerificationEmail } from "../services/api.js";

// Shown only when the server can send email and the account isn't verified yet; until
// then the server refuses uploads from this account.
export default function EmailVerificationBanner() {
  const { currentUser } = useAuth();
  const resend = useMutation({ mutationFn: resendVerificationEmail });

  if (!currentUser?.emailVerificationRequired || currentUser.emailVerifiedAt) {
    return null;
  }

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center">
      <MailCheck className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
      <p className="flex-1">
        {resend.isSuccess
          ? `We sent a new link to ${currentUser.email}. It works for 24 hours.`
          : resend.isError
            ? (resend.error.response?.data?.message ?? "Could not send the email. Try again in a few minutes.")
            : `Verify your email address (${currentUser.email}) to start uploading. Check your inbox for the link we sent.`}
      </p>
      {!resend.isSuccess ? (
        <Button variant="secondary" size="sm" onClick={() => resend.mutate()} disabled={resend.isPending}>
          {resend.isPending ? "Sending…" : "Send a new link"}
        </Button>
      ) : null}
    </div>
  );
}
