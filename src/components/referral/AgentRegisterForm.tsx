"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { resendSignupConfirmation, signUpAgent } from "@/app/actions/auth";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import PasswordInput from "@/components/ui/PasswordInput";
import { NIGERIA_STATES } from "@/lib/constants/nigeria-states";

export default function AgentRegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    setResendMsg(null);
    try {
      const formData = new FormData(e.currentTarget);
      const firstName = String(formData.get("firstName") || "").trim();
      const middleName = String(formData.get("middleName") || "").trim();
      const lastName = String(formData.get("lastName") || "").trim();
      if (!firstName || !lastName) { setError("Enter your first name and last name."); return; }
      formData.set("fullName", [firstName, middleName, lastName].filter(Boolean).join(" "));
      const password = String(formData.get("password") || "");
      const confirm = String(formData.get("confirmPassword") || "");
      if (password !== confirm) {
        setError("Passwords do not match");
        return;
      }
      const result = await signUpAgent(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      if (result?.requiresEmailConfirmation) {
        setPendingEmail(result.email || String(formData.get("email") || ""));
        setSuccess(
          "Your agent application was submitted. Please verify your email address before logging in. After verification, an administrator will still need to approve your agent application."
        );
        return;
      }
      setSuccess(
        "Your application has been submitted. Your agent account is awaiting admin approval. You can browse published subjects and topics while you wait; learning materials require a student subscription."
      );
      setTimeout(() => router.push("/register/agent/pending"), 1800);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("NEXT_REDIRECT") || msg.includes("Redirect")) {
        return;
      }
      setError(msg || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!pendingEmail) return;
    setResending(true);
    setResendMsg(null);
    setError(null);
    const fd = new FormData();
    fd.set("email", pendingEmail);
    fd.set("accountType", "agent");
    const res = await resendSignupConfirmation(fd);
    setResending(false);
    if (res?.error) { setError(res.error); return; }
    setResendMsg("If the account needs verification, a confirmation email has been sent.");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-white via-emerald-50 to-amber-50 p-5 shadow-xl sm:p-7">
      {error && (
        <div className="p-3 rounded-xl bg-red-50 text-error text-sm">{error}</div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-semibold leading-relaxed text-emerald-900">{success}</div>
      )}
      {resendMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{resendMsg}</div>
      )}
      {pendingEmail ? (
        <div className="space-y-3">
          <Button type="button" fullWidth variant="outline" loading={resending} onClick={handleResend}>
            Resend confirmation email
          </Button>
          <p className="text-center text-sm">
            <Link href="/login" className="text-primary font-semibold hover:underline">Go to login</Link>
          </p>
        </div>
      ) : (
        <>
          <p className="text-xs text-text-secondary">
            Already have a student account?{" "}
            <Link href="/login" className="text-primary font-medium">
              Sign in
            </Link>
            , then open{" "}
            <Link href="/profile/apply-agent" className="text-primary font-medium">
              Apply as agent
            </Link>{" "}
            from your profile.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input name="firstName" label="First name" placeholder="e.g. Ada" required />
            <Input name="middleName" label="Middle name (optional)" placeholder="e.g. Grace" />
            <Input name="lastName" label="Last name" placeholder="e.g. Okafor" required />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">State of Origin <span className="text-error">*</span></label>
            <select
              name="stateOfOrigin"
              required
              defaultValue=""
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="" disabled>Select your state</option>
              {NIGERIA_STATES.map((state) => (
                <option key={state === "FCT" ? "FCT (Abuja)" : state} value={state === "FCT" ? "FCT (Abuja)" : state}>
                  {state === "FCT" ? "FCT (Abuja)" : state}
                </option>
              ))}
            </select>
          </div>
          <Input name="email" type="email" label="Email" placeholder="e.g. ada@example.com" required />
          <Input name="phone" type="tel" label="Phone" placeholder="e.g. 08012345678" />
          <div className="rounded-xl border border-sky-200 bg-gradient-to-r from-sky-50 to-amber-50 p-3 text-sm font-medium text-slate-700">You can add your bank account after registration from your agent dashboard. The admin must verify and approve it before payouts can be sent.</div>
          <PasswordInput name="password" label="Password" required minLength={6} />
          <PasswordInput
            name="confirmPassword"
            label="Confirm password"
            required
            minLength={6}
          />
          <Button type="submit" fullWidth disabled={loading}>
            {loading ? "Submitting…" : "Apply as agent"}
          </Button>
        </>
      )}
    </form>
  );
}
