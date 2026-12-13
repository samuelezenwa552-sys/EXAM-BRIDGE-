"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  startAuthentication,
  browserSupportsWebAuthn,
} from "@simplewebauthn/browser";
import Button from "@/components/ui/Button";
import {
  startPasskeyLogin,
  finishPasskeyLogin,
} from "@/lib/actions/passkeys";

const EMAIL_KEY = "eb_last_email";
const ENABLED_KEY = "eb_fingerprint_enabled";

type Props = {
  email?: string;
  variant?: "student" | "admin";
};

export default function BiometricLoginButton({ email, variant = "student" }: Props) {
  const router = useRouter();
  const [supported, setSupported] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setSupported(browserSupportsWebAuthn());
    try {
      const saved = localStorage.getItem(EMAIL_KEY) || "";
      const enabled = localStorage.getItem(ENABLED_KEY) === "1";
      if (saved) setEmailInput(saved);
      if (saved && enabled) setOpen(true);
    } catch {
      // Storage may be unavailable; user can still open fingerprint login manually.
    }
  }, []);

  if (!supported) return null;

  async function onClick() {
    setError(null);
    const em = (email || emailInput || "").trim().toLowerCase();
    if (!em) {
      setError("Enter your account email to use fingerprint login.");
      return;
    }
    setLoading(true);
    try {
      const start = await startPasskeyLogin(em);
      if (!start.success) {
        setError(start.error);
        setLoading(false);
        return;
      }
      const authResp = await startAuthentication({ optionsJSON: start.options });
      const finish = await finishPasskeyLogin(em, authResp);
      if (!finish.success) {
        setError("error" in finish ? finish.error : "Login failed");
        setLoading(false);
        return;
      }
      try {
        localStorage.setItem(EMAIL_KEY, em);
        localStorage.setItem(ENABLED_KEY, "1");
      } catch { /* ignore */ }
      const dest =
        "redirectTo" in finish && finish.redirectTo
          ? finish.redirectTo
          : variant === "admin" ? "/admin/dashboard" : "/dashboard";
      router.replace(dest);
      router.refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Cancelled";
      if (!/cancel|abort/i.test(msg)) setError(msg);
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <Button type="button" variant="outline" fullWidth onClick={() => setOpen(true)}>
          <span aria-hidden>◎</span> Login with Fingerprint
        </Button>
      )}
      {open && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/35 px-3" role="dialog" aria-modal="true" aria-labelledby="fingerprint-login-title">
          <div className="mb-0 w-full max-w-md rounded-t-3xl border border-border bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-2xl animate-in slide-in-from-bottom duration-200">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
            <div className="text-center">
              <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 11a2 2 0 0 0-2 2c0 3-1 5-2 6" />
                  <path d="M14 13c0 4-1 6-2 8" />
                  <path d="M8 13a4 4 0 0 1 8 0c0 2-.2 4-1 6" />
                  <path d="M6 13a6 6 0 0 1 12 0" />
                  <path d="M4 13a8 8 0 0 1 16 0" />
                  <path d="M12 3v2" />
                </svg>
              </div>
              <h2 id="fingerprint-login-title" className="text-lg font-bold text-text-primary">Sign in with fingerprint</h2>
              <p className="mt-1 text-xs text-text-muted">Use the fingerprint registered on this device.</p>
            </div>
            {!email && (
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Your account email"
                autoComplete="username"
                className="mt-4 h-11 w-full rounded-lg border border-border bg-page px-3 text-sm text-text-primary"
              />
            )}
            {error && <p className="mt-3 text-center text-xs text-error">{error}</p>}
            <Button type="button" fullWidth loading={loading} className="mt-4" onClick={onClick}>
              Verify fingerprint
            </Button>
            <button type="button" className="mt-3 min-h-10 w-full text-sm font-semibold text-text-secondary" onClick={() => { setOpen(false); setError(null); }}>
              Use email and password instead
            </button>
          </div>
        </div>
      )}
    </>
  );
}
