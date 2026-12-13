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
  const [showWelcome, setShowWelcome] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData(e.currentTarget);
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
      setShowWelcome(true);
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
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      {error && (
        <div className="p-3 rounded-xl bg-red-50 text-error text-sm">{error}</div>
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
      <Input name="fullName" label="Full name" required />
      <Input name="email" type="email" label="Email" required />
      <Input name="phone" type="tel" label="Phone" />
      <Input name="bankName" label="Bank name" required />
      <Input name="accountNumber" label="Account number" required />
      <Input name="accountName" label="Account name" required />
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
      {showWelcome && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-labelledby="agent-welcome-title">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <span className="text-2xl font-bold">✓</span>
            </div>
            <h2 id="agent-welcome-title" className="text-xl font-bold text-text-primary">Welcome to ExamBridge!</h2>
            <p className="mt-2 text-sm leading-6 text-text-secondary">
              Your agent application has been submitted. While it awaits admin approval, explore the student dashboard to see our subjects, topics and learning features.
            </p>
            <p className="mt-3 text-sm leading-6 text-text-secondary">
              Learning materials remain subscription-locked. Once your application is approved, your next login will take you directly to your Agent Dashboard.
            </p>
            <Button type="button" fullWidth className="mt-5" onClick={() => { router.push("/dashboard"); router.refresh(); }}>
              Okay, browse ExamBridge
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
