"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Input from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import Button from "@/components/ui/Button";
import { resendSignupConfirmation, signUpStudent } from "@/app/actions/auth";
import { NIGERIA_STATES } from "@/lib/constants/nigeria-states";

type SubjectOption = { id: string; name: string; letter: string; slug: string };

export default function RegisterForm({ subjects = [] }: { subjects: SubjectOption[] }) {
  const searchParams = useSearchParams();
  const urlRefCode = (searchParams.get("ref") || "").trim().toUpperCase();
  const [manualRefCode, setManualRefCode] = useState(urlRefCode);
  const refCode = manualRefCode.trim().toUpperCase();
  const [step, setStep] = useState<1 | 2>(1);
  const [details, setDetails] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  function continueToSubjects(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const next: Record<string, string> = {};
    ["firstName", "middleName", "lastName", "email", "phone", "stateOfOrigin", "password", "confirmPassword", "terms"].forEach((key) => {
      next[key] = String(data.get(key) || "");
    });
    if (!next.firstName.trim()) return setError("Please enter your first name.");
    if (!next.lastName.trim()) return setError("Please enter your last name.");
    if (!next.stateOfOrigin) return setError("Please select your state of origin.");
    if (next.password.length < 6) return setError("Password must contain at least 6 characters.");
    if (next.password !== next.confirmPassword) return setError("Passwords do not match.");
    if (!next.terms) return setError("Please accept the terms of use.");
    setDetails(next);
    setError(null);
    setStep(2);
  }

  async function finishRegistration(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected.length) return setError("Select at least one subject to continue.");
    setLoading(true);
    setError(null);
    const formData = new FormData();
    Object.entries(details).forEach(([key, value]) => formData.set(key, value));
    // Build full name from first, middle, last for Supabase auth
    const fname = details["firstName"] || "";
    const mname = details["middleName"] || "";
    const lname = details["lastName"] || "";
    formData.set("fullName", [fname, mname.trim(), lname].filter(Boolean).join(" "));
    formData.set("ref", refCode);
    selected.forEach((id) => formData.append("subjectIds", id));
    try {
      const result = await signUpStudent(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      if (result?.requiresEmailConfirmation) {
        setPendingEmail(result.email || details.email || null);
        return;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Registration failed.";
      if (!message.includes("NEXT_REDIRECT")) setError(message);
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
    fd.set("accountType", "student");
    const res = await resendSignupConfirmation(fd);
    setResending(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    setResendMsg("If the account needs verification, a new confirmation email has been sent.");
  }

  if (pendingEmail) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-xl text-emerald-700">✉️</div>
          <h2 className="font-heading text-lg font-bold text-emerald-950">Verify your email</h2>
          <p className="mt-2 text-sm leading-relaxed text-emerald-900">
            We sent a confirmation link to <span className="font-semibold">{pendingEmail}</span>.
            Please verify your email before logging in. Your ExamBridge account will only be accessible after email verification.
          </p>
        </div>
        {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {resendMsg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{resendMsg}</div>}
        <Button type="button" fullWidth variant="outline" loading={resending} onClick={handleResend}>
          Resend confirmation email
        </Button>
        <p className="text-center text-xs text-text-muted">
          Didn&apos;t get it? Check spam/junk, then wait a few minutes before resending.
        </p>
        <p className="text-center text-sm">
          <a href="/login" className="font-semibold text-primary hover:underline">Go to login</a>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2" aria-label={`Registration step ${step} of 2`}>
        <div className={`h-2 flex-1 rounded-full ${step >= 1 ? "bg-primary" : "bg-border"}`} />
        <div className={`h-2 flex-1 rounded-full ${step >= 2 ? "bg-primary" : "bg-border"}`} />
        <span className="text-xs font-bold text-primary">Step {step} of 2</span>
      </div>
      {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {step === 1 ? (
        <form onSubmit={continueToSubjects} className="space-y-4">
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
            Step 1: Enter your personal details. In Step 2, choose the subjects you want to study.
          </p>
          <div className="space-y-1">
            <label htmlFor="referralCode" className="block text-sm font-medium text-text-primary">Agent referral code <span className="font-normal text-text-muted">(optional)</span></label>
            <Input id="referralCode" name="ref" value={manualRefCode} onChange={(event) => setManualRefCode(event.target.value.toUpperCase())} placeholder="Enter agent code, if you have one" />
            {urlRefCode && <p className="text-xs font-medium text-emerald-700">Referral code {urlRefCode} has been applied automatically.</p>}
          </div>
          <Input name="firstName" label="First name" placeholder="Ada" required />
          <Input name="middleName" label="Middle name (optional)" placeholder="Grace" />
          <Input name="lastName" label="Last name" placeholder="Okafor" required />
          <Input name="email" type="email" label="Email" placeholder="you@email.com" required />
          <Input name="phone" type="tel" label="Phone" placeholder="+234 800 000 0000" />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">State of Origin <span className="text-error">*</span></label>
            <select name="stateOfOrigin" required defaultValue="" className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/30">
              <option value="" disabled>Select your state</option>
              {NIGERIA_STATES.map((state) => <option key={state} value={state === "FCT" ? "FCT (Abuja)" : state}>{state === "FCT" ? "FCT (Abuja)" : state}</option>)}
            </select>
          </div>
          <PasswordInput name="password" label="Password" placeholder="Min 6 characters" required autoComplete="new-password" minLength={6} />
          <PasswordInput name="confirmPassword" label="Confirm password" required autoComplete="new-password" minLength={6} />
          <label className="flex items-start gap-2 text-sm text-text-secondary"><input type="checkbox" name="terms" required className="mt-1" />I agree to the terms of use</label>
          <Button type="submit" fullWidth>Continue to subject selection</Button>
        </form>
      ) : (
        <form onSubmit={finishRegistration} className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <h2 className="font-bold text-primary-dark">Step 2: Choose your subjects</h2>
            <p className="mt-1 text-sm text-emerald-900">The subjects you select will appear first under My Subjects. You can add or remove subjects later.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {subjects.map((subject) => {
              const checked = selected.includes(subject.id);
              return <label key={subject.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition ${checked ? "border-primary bg-emerald-50" : "border-border bg-white hover:border-primary/40"}`}>
                <input type="checkbox" checked={checked} onChange={(e) => setSelected((old) => e.target.checked ? [...old, subject.id] : old.filter((id) => id !== subject.id))} className="h-5 w-5 accent-emerald-700" />
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{subject.letter}</span>
                <span className="font-semibold text-text-primary">{subject.name}</span>
              </label>;
            })}
          </div>
          {subjects.length === 0 && <p className="text-sm text-amber-800">There are no published subjects available yet. Please try again later.</p>}
          <p className="text-sm font-semibold text-primary">{selected.length} subject{selected.length === 1 ? "" : "s"} selected</p>
          <div className="flex gap-3">
            <Button type="button" variant="outline" fullWidth onClick={() => { setError(null); setStep(1); }}>Back</Button>
            <Button type="submit" fullWidth loading={loading} disabled={!selected.length || loading}>Create account</Button>
          </div>
        </form>
      )}
    </div>
  );
}
