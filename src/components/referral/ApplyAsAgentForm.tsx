"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { applyAsAgent } from "@/app/actions/auth";
import Button from "@/components/ui/Button";

export default function ApplyAsAgentForm() {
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
      const result = await applyAsAgent(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setSuccess(
        "Application submitted. An administrator will review it. Your student account and progress are unchanged."
      );
      setTimeout(() => router.push("/profile"), 2000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Request failed";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-border bg-surface p-4 max-w-md">
      {error && <div className="p-3 rounded-xl bg-red-50 text-error text-sm">{error}</div>}
      {success && (
        <div className="p-3 rounded-xl bg-green-50 text-green-800 text-sm">{success}</div>
      )}
      <p className="text-sm text-text-secondary">
        Apply using your existing student account. You keep full access to subjects, CBT and materials.
        Agent tools unlock after admin approval.
      </p>
      <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm font-medium text-slate-700">After approval, add your bank account from the Agent Dashboard. The admin will verify and approve it before payouts can be sent.</div>
      <Button type="submit" fullWidth disabled={loading}>
        {loading ? "Submitting…" : "Submit agent application"}
      </Button>
    </form>
  );
}
