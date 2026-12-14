"use client";

import { useState } from "react";
import { verifyOfflineIdentity, getOfflineIdentity } from "@/lib/offline/identity";
import DownloadsClient from "@/components/student/DownloadsClient";

export default function OfflineAccess() {
  const saved = getOfflineIdentity();
  const [email, setEmail] = useState(saved?.email || "");
  const [password, setPassword] = useState("");
  const [identity, setIdentity] = useState<ReturnType<typeof getOfflineIdentity>>(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  async function unlock(event: React.FormEvent) {
    event.preventDefault();
    setChecking(true);
    setError("");
    try {
      const verified = await verifyOfflineIdentity(email, password);
      if (!verified) setError("Offline login failed. Use the email and password from the last successful login on this device.");
      else setIdentity(verified);
    } catch {
      setError("This browser could not verify the saved offline account.");
    } finally {
      setChecking(false);
      setPassword("");
    }
  }

  if (identity) {
    return <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-primary/15 bg-white/95 px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div><p className="font-heading font-bold text-primary-dark">Exam Bridge · Offline</p><p className="text-xs text-text-muted">{identity.fullName}</p></div>
          <button type="button" onClick={() => setIdentity(null)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">Lock</button>
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-5">
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Offline access is limited to this account&apos;s downloaded materials. Each download expires 30 days after it was saved.</div>
        <DownloadsClient ownerId={identity.userId} offlineMode />
      </div>
    </div>;
  }

  return <main className="min-h-screen bg-gradient-to-br from-primary-dark via-primary to-accent-dark px-4 py-10 flex items-center justify-center">
    <form onSubmit={unlock} className="w-full max-w-md space-y-4 rounded-2xl border border-white/40 bg-white p-6 shadow-xl">
      <div className="text-center"><h1 className="font-heading text-2xl font-extrabold text-primary-dark">Offline Login</h1><p className="mt-1 text-sm text-text-secondary">Unlock materials saved on this device.</p></div>
      {!saved ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Offline login has not been set up on this device yet. Connect to the internet and sign in once to enable it.</p> : <>
        <label className="block text-sm font-semibold text-text-primary">Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required autoComplete="username" className="mt-1 h-11 w-full rounded-xl border border-border px-3 font-normal" /></label>
        <label className="block text-sm font-semibold text-text-primary">Password<input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required autoComplete="current-password" className="mt-1 h-11 w-full rounded-xl border border-border px-3 font-normal" /></label>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={checking} className="w-full rounded-xl bg-primary px-4 py-3 font-bold text-white disabled:opacity-60">{checking ? "Checking…" : "Unlock offline materials"}</button>
      </>}
      <a href="/login" className="block text-center text-sm font-semibold text-primary hover:underline">Return to online login</a>
    </form>
  </main>;
}
