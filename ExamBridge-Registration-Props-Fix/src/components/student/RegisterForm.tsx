"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Input from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import Button from "@/components/ui/Button";
import { getRegistrationSubjects, signUpStudent } from "@/app/actions/auth";
import { NIGERIA_STATES } from "@/lib/constants/nigeria-states";

type RegistrationSubject = { id: string; name: string; letter: string; slug: string };

type RegisterFormProps = {
  subjects?: RegistrationSubject[];
};

export default function RegisterForm({ subjects: initialSubjects }: RegisterFormProps = {}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const refCode = searchParams.get("ref") || "";
  const [step, setStep] = useState<"details" | "subjects">("details");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [subjects, setSubjects] = useState<RegistrationSubject[]>(initialSubjects ?? []);
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState<FormData | null>(null);
  const [created, setCreated] = useState(false);

  useEffect(() => {
    if (initialSubjects?.length) {
      setSubjects(initialSubjects);
      return;
    }
    let active = true;
    getRegistrationSubjects().then((rows) => {
      if (active) setSubjects(rows as RegistrationSubject[]);
    }).catch(() => {
      if (active) setSubjects([]);
    });
    return () => { active = false; };
  }, [initialSubjects]);

  function continueToSubjects(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") || "");
    const confirm = String(form.get("confirmPassword") || "");
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!String(form.get("stateOfOrigin") || "").trim()) {
      setError("Please select your state of origin.");
      return;
    }
    if (!subjects.length) {
      setError("We could not load the available subjects. Please refresh and try again.");
      return;
    }
    setDetails(form);
    setStep("subjects");
  }

  async function finishRegistration() {
    if (!details) return;
    if (!selected.length) {
      setError("Please select at least one subject to continue.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await signUpStudent(details, selected);
      if (result?.error) {
        setError(result.error);
      } else if (result?.success) {
        setCreated(true);
        window.setTimeout(() => router.replace("/dashboard"), 1400);
      }
    } catch (err) {
      const digest = (err as { digest?: string })?.digest;
      if (digest?.startsWith("NEXT_REDIRECT")) throw err;
      console.error("Student registration failed", err);
      setError("We could not complete your registration. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center space-y-3">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl font-bold text-green-700">✓</div>
        <h2 className="text-xl font-heading font-bold text-green-900">Registration successful!</h2>
        <p className="text-sm text-green-800">Your ExamBridge account and selected subjects have been saved. Taking you to your dashboard…</p>
        <div className="text-xs font-medium text-green-700">Please wait</div>
      </div>
    );
  }

  if (step === "subjects") {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-primary/10 border border-primary/20 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">Step 2 of 2</p>
          <h2 className="mt-1 text-lg font-heading font-bold text-text-primary">Choose your subjects</h2>
          <p className="mt-1 text-sm text-text-secondary">Select the subjects you are preparing for. You can add or change them later.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {subjects.map((subject) => {
            const checked = selected.includes(subject.id);
            return (
              <button
                key={subject.id}
                type="button"
                aria-pressed={checked}
                onClick={() => setSelected((current) => checked ? current.filter((id) => id !== subject.id) : [...current, subject.id])}
                className={`min-h-16 rounded-xl border-2 p-3 text-left transition ${checked ? "border-primary bg-primary/10 ring-2 ring-primary/10" : "border-border bg-surface hover:border-primary/50"}`}
              >
                <span className="flex items-center gap-2">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${checked ? "bg-primary text-white" : "bg-secondary text-text-primary"}`}>{subject.letter}</span>
                  <span className="text-sm font-semibold text-text-primary">{subject.name}</span>
                  <span className={`ml-auto text-xs font-bold ${checked ? "text-primary" : "text-text-muted"}`}>{checked ? "✓" : "+"}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-text-secondary">{selected.length} subject{selected.length === 1 ? "" : "s"} selected. You can still explore all subjects after registration; subscription is required to access protected learning materials.</p>
        {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-error">{error}</div>}
        <div className="flex gap-3">
          <Button type="button" variant="outline" fullWidth disabled={loading} onClick={() => { setError(null); setStep("details"); }}>Back</Button>
          <Button type="button" fullWidth loading={loading} disabled={loading} onClick={finishRegistration}>Submit and create account</Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={continueToSubjects} className="space-y-4">
      <div className="rounded-2xl bg-primary/10 border border-primary/20 p-3">
        <p className="text-xs font-bold uppercase tracking-wider text-primary">Step 1 of 2</p>
        <p className="mt-1 text-sm text-text-secondary">Enter your details first. You will choose your subjects on the next screen.</p>
      </div>
      <div>
        <label htmlFor="referralCode" className="mb-1.5 block text-sm font-medium text-text-primary">Agent Referral Code (Optional)</label>
        <input id="referralCode" name="referralCode" type="text" defaultValue={refCode} placeholder="Enter agent referral code" autoCapitalize="characters" maxLength={32} className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-text-primary uppercase focus:outline-none focus:ring-2 focus:ring-primary/30" />
      </div>
      {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-error">{error}</div>}
      <Input name="firstName" label="First name" placeholder="Ada" required />
      <Input name="middleName" label="Middle name (optional)" placeholder="Optional" />
      <Input name="lastName" label="Surname" placeholder="Okafor" required />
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
  );
}
