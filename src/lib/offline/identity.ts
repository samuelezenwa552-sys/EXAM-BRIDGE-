"use client";

const STORAGE_KEY = "exambridge.offline.identity.v1";
const ITERATIONS = 150_000;

export type OfflineIdentity = {
  email: string;
  userId: string;
  fullName: string;
  salt: string;
  verifier: string;
  createdAt: number;
};

function toBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary);
}

function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}

async function derive(password: string, salt: Uint8Array) {
  const passwordBytes = new TextEncoder().encode(password);
  const saltBytes = new Uint8Array(salt);
  const key = await crypto.subtle.importKey("raw", passwordBytes, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes.buffer, iterations: ITERATIONS, hash: "SHA-256" },
    key,
    256
  );
  return new Uint8Array(bits);
}

/** Stores a salted password verifier locally; the password itself is never stored. */
export async function saveOfflineIdentity(input: { email: string; password: string; userId: string; fullName: string }) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const verifier = await derive(input.password, salt);
  const record: OfflineIdentity = {
    email: input.email.trim().toLowerCase(),
    userId: input.userId,
    fullName: input.fullName,
    salt: toBase64(salt),
    verifier: toBase64(verifier),
    createdAt: Date.now(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
}

export function getOfflineIdentity(): OfflineIdentity | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineIdentity;
    return parsed.userId && parsed.email && parsed.salt && parsed.verifier ? parsed : null;
  } catch { return null; }
}

export async function verifyOfflineIdentity(email: string, password: string) {
  const saved = getOfflineIdentity();
  if (!saved || saved.email !== email.trim().toLowerCase() || !password) return null;
  const candidate = await derive(password, fromBase64(saved.salt));
  const expected = fromBase64(saved.verifier);
  if (candidate.length !== expected.length) return null;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) diff |= candidate[i] ^ expected[i];
  return diff === 0 ? saved : null;
}
