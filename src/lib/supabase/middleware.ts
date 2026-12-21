import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

type CookieToSet = {
  name: string;
  value: string;
  options?: Record<string, unknown>;
};

function cookieOptions(options?: Record<string, unknown>) {
  return {
    path: "/",
    sameSite: "lax" as const,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    ...options,
  };
}

const PUBLIC_STUDENT = new Set([
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/subscribe",
  "/subscribe/pending",
  "/subscribe/success",
]);

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(
            name,
            value,
            cookieOptions(options) as never
          )
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isAdminRoute = path.startsWith("/admin");
  const isAdminLogin = path === "/admin/login";
  const visited = request.cookies.get("eb_visited")?.value === "1";
  const emailConfirmed = Boolean(user?.email_confirmed_at);

  // --- Admin routes ---
  if (isAdminLogin) {
    if (user) {
      if (!emailConfirmed) {
        // Unverified authenticated admin must remain on /admin/login and see
        // a verification-required message. No redirect at all (no loop).
        // Set a readable hint cookie so the login page can show the message
        // even when the URL has no ?verify=required param.
        supabaseResponse.cookies.set("eb_admin_verify", "1", {
          path: "/",
          sameSite: "lax",
          httpOnly: false,
          secure: process.env.NODE_ENV === "production",
          maxAge: 300,
        });
        return supabaseResponse;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      if (profile?.role === "admin") {
        const u = request.nextUrl.clone();
        u.pathname = "/admin/dashboard";
        return NextResponse.redirect(u);
      }
      // Authenticated, verified, but not an admin: keep them on login page
      // (sign-in action also enforces this). No privilege escalation.
    }
    // Not authenticated: allow admin login page to render.
    return supabaseResponse;
  }

  if (isAdminRoute) {
    if (!user) {
      const u = request.nextUrl.clone();
      u.pathname = "/admin/login";
      return NextResponse.redirect(u);
    }
    if (!emailConfirmed) {
      const u = request.nextUrl.clone();
      u.pathname = "/admin/login";
      u.searchParams.set("verify", "required");
      return NextResponse.redirect(u);
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (profile?.role !== "admin") {
      const u = request.nextUrl.clone();
      u.pathname = "/dashboard";
      return NextResponse.redirect(u);
    }
    return supabaseResponse;
  }

  // --- Agent routes (capability on referral_profiles, not profiles.role) ---
  if (path.startsWith("/agent")) {
    if (!user) {
      const u = request.nextUrl.clone();
      u.pathname = "/login";
      return NextResponse.redirect(u);
    }
    if (!emailConfirmed) {
      const u = request.nextUrl.clone();
      u.pathname = "/login";
      u.searchParams.set("verify", "required");
      u.searchParams.set("next", path);
      return NextResponse.redirect(u);
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (profile?.role === "admin") {
      const u = request.nextUrl.clone();
      u.pathname = "/admin/dashboard";
      return NextResponse.redirect(u);
    }
    const { data: refProf } = await supabase
      .from("referral_profiles")
      .select("status, account_type")
      .eq("user_id", user.id)
      .maybeSingle();
    // Pending, active, rejected, suspended agents may open /agent (UI gates features)
    const isAgentApp =
      refProf &&
      refProf.account_type === "agent" &&
      ["pending", "active", "rejected", "suspended"].includes(refProf.status);
    if (!isAgentApp) {
      const u = request.nextUrl.clone();
      u.pathname = "/dashboard";
      return NextResponse.redirect(u);
    }
    return supabaseResponse;
  }


  // --- Student / public ---
  // Set eb_visited on first non-admin visit (readable by JS: httpOnly false)
  if (!visited && !isAdminRoute) {
    supabaseResponse.cookies.set("eb_visited", "1", {
      path: "/",
      sameSite: "lax",
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  // Returning visitor, not logged in, on landing → login
  if (visited && !user && path === "/") {
    const u = request.nextUrl.clone();
    u.pathname = "/login";
    return NextResponse.redirect(u);
  }

  // Auth callback (password recovery / email confirmation code exchange) — always public
  if (path.startsWith("/auth/")) {
    return supabaseResponse;
  }

  // A logged-in but unverified user must verify email before protected access.
  // Keep callback/reset-password/public pages reachable so recovery and
  // confirmation can complete without redirect loops.
  if (user && !emailConfirmed) {
    const verifyPublic =
      path === "/" ||
      path === "/login" ||
      path === "/register" ||
      path === "/forgot-password" ||
      path === "/reset-password" ||
      path === "/subscribe" ||
      path === "/subscribe/pending" ||
      path === "/subscribe/success" ||
      path.startsWith("/subscribe") ||
      path.startsWith("/forgot-password") ||
      path.startsWith("/reset-password") ||
      path.startsWith("/auth/");
    if (!verifyPublic) {
      const u = request.nextUrl.clone();
      u.pathname = "/login";
      u.searchParams.set("verify", "required");
      u.searchParams.set("next", path);
      return NextResponse.redirect(u);
    }
  }

  // Logged-in verified users away from login/register/landing — BUT keep /reset-password
  // so recovery sessions can set a new password without being bounced to dashboard
  if (
    user &&
    emailConfirmed &&
    (path === "/login" || path === "/register" || path === "/")
  ) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    const u = request.nextUrl.clone();
    u.pathname =
      profile?.role === "admin"
        ? "/admin/dashboard"
        : profile?.role === "agent"
          ? "/agent/dashboard"
          : "/dashboard";
    return NextResponse.redirect(u);
  }

  // Guest may browse subjects list (preview) — not other student app routes
  const guestAllowed =
    path === "/subjects" ||
    PUBLIC_STUDENT.has(path) ||
    path.startsWith("/subscribe") ||
    path.startsWith("/forgot-password") ||
    path.startsWith("/reset-password");

  const protectedPrefixes = [
    "/dashboard",
    "/cbt",
    "/progress",
    "/results",
    "/notifications",
    "/profile",
    "/settings",
    "/referrals",
  ];
  // Subject detail requires login (guest uses modal on list)
  const needsAuth =
    protectedPrefixes.some((p) => path === p || path.startsWith(p + "/")) ||
    path.startsWith("/subjects/");

  if (needsAuth && !user) {
    const u = request.nextUrl.clone();
    u.pathname = "/login";
    u.searchParams.set("next", path);
    return NextResponse.redirect(u);
  }

  // Agent-only accounts may preview the student dashboard, published subjects,
  // topic pages and profile/subscription flow. Full student tools require an
  // active student subscription. Dual-role student-agents keep normal access.
  if (user && needsAuth) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status, subscription_expires_at")
      .eq("id", user.id)
      .single();

    if (profile?.role === "agent") {
      const hasStudentSubscription =
        profile.status === "active" &&
        !!profile.subscription_expires_at &&
        new Date(profile.subscription_expires_at).getTime() > Date.now();
      const isStudentPreviewRoute =
        path === "/dashboard" ||
        path === "/subjects" ||
        path.startsWith("/subjects/") ||
        path === "/profile";

      if (!hasStudentSubscription && !isStudentPreviewRoute) {
        const u = request.nextUrl.clone();
        u.pathname = "/agent/dashboard";
        return NextResponse.redirect(u);
      }
    }
  }

  // Logged-in agent hitting login → agent dashboard
  if (user && (path === "/login" || path === "/register" || path === "/")) {
    // already handled above for generic redirect; ensure agent path
  }

  return supabaseResponse;
}
