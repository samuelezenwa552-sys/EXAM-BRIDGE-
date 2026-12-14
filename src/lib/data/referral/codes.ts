/** Generate a unique-looking referral code: EB + 6 alphanumeric (uppercase). */
export function generateReferralCode(seed?: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let body = "";
  if (seed) {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    for (let i = 0; i < 6; i++) {
      body += alphabet[h % alphabet.length];
      h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    }
  } else {
    for (let i = 0; i < 6; i++) {
      body += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `EB${body}`;
}

export function siteBaseUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "")
    .trim()
    .replace(/^NEXT_PUBLIC_SITE_URL\s*=\s*/i, "")
    .replace(/^['\"]|['\"]$/g, "")
    .replace(/\/$/, "");
  const valid = /^https?:\/\//i.test(configured) ? configured : "https://exam-bridge-one.vercel.app";
  return valid;
}

export function referralLink(code: string): string {
  return `${siteBaseUrl()}/register?ref=${encodeURIComponent(code)}`;
}
