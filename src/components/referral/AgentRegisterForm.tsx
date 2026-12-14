"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signUpAgent } from "@/app/actions/auth";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import PasswordInput from "@/components/ui/PasswordInput";

export default function AgentRegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const formData = new FormData(e.currentTarget);
      const firstName = String(formData.get("firstName") || "").trim();
      const middleName = String(formData.get("middleName") || "").trim();
      const surname = String(formData.get("surname") || "").trim();
      if (!firstName || !surname) { setError("Enter your first name and surname."); return; }
      formData.set("fullName", [firstName, middleName, surname].filter(Boolean).join(" "));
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

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-white via-emerald-50 to-amber-50 p-5 shadow-xl sm:p-7">
      {error && (
        <div className="p-3 rounded-xl bg-red-50 text-error text-sm">{error}</div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-semibold leading-relaxed text-emerald-900">{success}</div>
      )}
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
        <Input name="middleName" label="Middle name" placeholder="e.g. Grace" />
        <Input name="surname" label="Surname" placeholder="e.g. Okafor" required />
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
    </form>
  );
}
