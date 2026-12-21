"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Input from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import Button from "@/components/ui/Button";
import { resendSignupConfirmation, signInStudent } from "@/app/actions/auth";

export default function LoginForm() {
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [emailValue, setEmailValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const err = searchParams.get("error");
    const verify = searchParams.get("verify");
    const verified = searchParams.get("verified");
    if (verified === "1") {
      setInfo("Email verified successfully. You can now log in.");
    }
    if (err === "verification_link_invalid") {
      setError("This verification link is invalid or has expired. Please request a new confirmation email below.");
      setNeedsVerification(true);
    }
    if (verify === "required") {
      setError("Please verify your email before accessing your account.");
      setNeedsVerification(true);
    }
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    const formData = new FormData(e.currentTarget);
    const result = await signInStudent(formData);
    if (result?.error) {
      setError(result.error);
      setNeedsVerification(Boolean(result.requiresEmailConfirmation));
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!emailValue.trim()) {
      setError("Enter your email address first so we can resend the confirmation link.");
      return;
    }
    setResending(true);
    setError(null);
    const fd = new FormData();
    fd.set("email", emailValue.trim());
    // Shared login form (students/agents): omit accountType so server resolves
    // the safe destination by profile role. Avoids misrouting agent resends.
    const res = await resendSignupConfirmation(fd);
    setResending(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    setInfo("If the account needs verification, a confirmation email has been sent. Please check your inbox and spam folder.");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {info && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{info}</div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 text-error text-sm">{error}</div>
      )}
      <Input
        name="email"
        type="email"
        label="Email"
        placeholder="you@email.com"
        required
        autoComplete="email"
        value={emailValue}
        onChange={(e) => setEmailValue(e.target.value)}
      />
      <div>
        <PasswordInput
          name="password"
          label="Password"
          placeholder="Your password"
          required
          autoComplete="current-password"
        />
        <div className="mt-1.5 text-right">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>
      </div>
      <Button type="submit" fullWidth loading={loading}>
        Log in
      </Button>
      {needsVerification && (
        <Button type="button" fullWidth variant="outline" loading={resending} onClick={handleResend}>
          Resend confirmation email
        </Button>
      )}
    </form>
  );
}
