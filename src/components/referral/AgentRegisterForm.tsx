"use client";

import { useState } from "react";
import { signUpAgent } from "@/app/actions/auth";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import PasswordInput from "@/components/ui/PasswordInput";

export default function AgentRegisterForm() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const password = String(formData.get("password") || "");
    const confirm = String(formData.get("confirmPassword") || "");
    if (password !== confirm) {
      setError("Passwords do not match");
      setLoading(false);
      return;
    }
    const result = await signUpAgent(formData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      {error && (
        <div className="p-3 rounded-xl bg-red-50 text-error text-sm">{error}</div>
      )}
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
    </form>
  );
}
