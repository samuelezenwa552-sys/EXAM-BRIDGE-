import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";

type CookieToSet = {
  name: string;
  value: string;
  options?: Record<string, unknown>;
};

/**
 * Handles Supabase Auth email links (password recovery, signup confirmation,
 * magic link). Email redirectTo should point here, e.g.:
 *   https://YOUR_DOMAIN/auth/callback?next=/reset-password
 *   https://YOUR_DOMAIN/auth/callback?next=/dashboard
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextRaw = searchParams.get("next") || "/dashboard";
  // Only allow relative paths (open-redirect protection)
  const next =
    nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/dashboard";

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if ((code || (tokenHash && type)) && url && key) {
    const redirectUrl = new URL(next, origin);
    if (type === "signup" || type === "email_change") {
      redirectUrl.searchParams.set("verified", "1");
    }
    const response = NextResponse.redirect(redirectUrl);

    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options as never);
          });
        },
      },
    });

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return response;
      }
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      });
      if (!error) {
        return response;
      }
    }
  }

  // Fallback: send user to the most relevant page with a clear error.
  const fallbackPath =
    next === "/reset-password" || type === "recovery"
      ? "/reset-password"
      : "/login";
  const fail = new URL(fallbackPath, origin);
  fail.searchParams.set(
    "error",
    fallbackPath === "/reset-password" ? "link_expired" : "verification_link_invalid"
  );
  return NextResponse.redirect(fail);
}
