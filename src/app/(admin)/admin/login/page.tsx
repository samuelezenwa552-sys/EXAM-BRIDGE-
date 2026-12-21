"use client";

import { Suspense, useActionState, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Logo from "@/components/brand/Logo";
import Input from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import Button from "@/components/ui/Button";
import { resendSignupConfirmation, signInAdmin } from "@/app/actions/auth";
import type { AuthResult } from "@/app/actions/auth";

async function signInAdminAction(
  _prev: AuthResult | null,
  formData: FormData
): Promise<AuthResult> {
  return signInAdmin(formData);
}

function AdminLoginInner() {
  const searchParams = useSearchParams();
  const [state, formAction, pending] = useActionState(signInAdminAction, null);
  const [emailValue, setEmailValue] = useState("");
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [resendErr, setResendErr] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const cookieHint =
      typeof document !== "undefined" &&
      document.cookie.split("; ").some((c) => c === "eb_admin_verify=1");
    if (searchParams.get("verify") === "required" || cookieHint) {
      setResendErr("Please verify your admin email before accessing the admin dashboard.");
      if (cookieHint && searchParams.get("verify") !== "required") {
        // Reflect verification state in URL without a server redirect loop.
        const url = new URL(window.location.href);
        url.searchParams.set("verify", "required");
        window.history.replaceState({}, "", url.toString());
      }
    }
  }, [searchParams]);

  async function handleResend() {
    // Clear the middleware hint cookie once user acts.
    if (typeof document !== "undefined") {
      document.cookie = "eb_admin_verify=; path=/; max-age=0; SameSite=Lax";
    }
    if (!emailValue.trim()) {
      setResendErr("Enter your email address first so we can resend the confirmation link.");
      return;
    }
    setResending(true);
    setResendErr(null);
    setResendMsg(null);
    const fd = new FormData();
    fd.set("email", emailValue.trim());
    fd.set("accountType", "admin");
    const res = await resendSignupConfirmation(fd);
    setResending(false);
    if (res?.error) {
      setResendErr(res.error);
      return;
    }
    setResendMsg("If the account needs verification, a confirmation email has been sent.");
  }

  const showResend = Boolean(state?.requiresEmailConfirmation || searchParams.get("verify") === "required" || resendErr?.toLowerCase().includes("verify"));

  return (
    <div className="min-h-screen w-full flex items-center justify-center px-4 py-10 bg-gradient-to-br from-primary-dark via-primary to-accent-dark">
      <div className="w-full max-w-[420px] rounded-2xl bg-surface shadow-elevated border border-border p-6 sm:p-8 space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <Logo size={72} />
          <p className="font-heading font-bold text-primary text-lg">Exam Bridge</p>
          <h1 className="font-heading text-xl font-bold text-text-primary mt-1">
            Admin Sign In
          </h1>
          <p className="text-sm text-text-secondary">Authorized staff only</p>
        </div>
        <form action={formAction} className="space-y-4">
          {state?.error && (
            <div className="p-3 rounded-xl bg-red-50 text-error text-sm">
              {state.error}
            </div>
          )}
          {resendErr && !state?.error && (
            <div className="p-3 rounded-xl bg-red-50 text-error text-sm">
              {resendErr}
            </div>
          )}
          {resendMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
              {resendMsg}
            </div>
          )}
          <Input
            label="Email"
            name="email"
            type="email"
            required
            placeholder="admin@example.com"
            value={emailValue}
            onChange={(e) => setEmailValue(e.target.value)}
          />
          <div>
            <PasswordInput label="Password" name="password" required autoComplete="current-password" />
            <div className="mt-1.5 text-right">
              <a
                href="/forgot-password"
                className="text-xs font-medium text-primary hover:underline"
              >
                Forgot password?
              </a>
            </div>
          </div>
          <Button type="submit" fullWidth loading={pending}>
            Sign in
          </Button>
          {showResend && (
            <Button type="button" fullWidth variant="outline" loading={resending} onClick={handleResend}>
              Resend confirmation email
            </Button>
          )}
        </form>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-primary-dark text-white">Loading…</div>}>
      <AdminLoginInner />
    </Suspense>
  );
}
