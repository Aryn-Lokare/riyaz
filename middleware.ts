import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/src/lib/supabase/env";

const PROTECTED_PREFIXES = ["/dashboard", "/onboarding", "/play", "/trainer", "/dev"];

function applySecurityHeaders(response: NextResponse) {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), geolocation=(), microphone=(self)"
  );
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    return applySecurityHeaders(NextResponse.next());
  }

  const isDemoUser = request.cookies.get("riyaz_demo_user")?.value === "1";
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));

  if (isDemoUser && isProtected) {
    return applySecurityHeaders(NextResponse.next());
  }

  const env = getSupabaseEnv();

  // If Supabase env vars aren't configured or URL is invalid, fail closed on protected routes
  if (!env) {
    if (isProtected) {
      const authUrl = request.nextUrl.clone();
      authUrl.pathname = "/auth";
      authUrl.searchParams.set("next", pathname);
      return applySecurityHeaders(NextResponse.redirect(authUrl));
    }
    return applySecurityHeaders(NextResponse.next());
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request: { headers: request.headers },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    user = null;
  }

  if (!user && !isDemoUser && isProtected) {
    const authUrl = request.nextUrl.clone();
    authUrl.pathname = "/auth";
    authUrl.searchParams.set("next", pathname);
    return applySecurityHeaders(NextResponse.redirect(authUrl));
  }

  if ((user || isDemoUser) && pathname === "/auth") {
    const onboardingDone = isDemoUser
      ? true
      : Boolean(user?.user_metadata?.onboarding_completed);
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = onboardingDone ? "/dashboard" : "/onboarding";
    targetUrl.search = "";
    return applySecurityHeaders(NextResponse.redirect(targetUrl));
  }

  return applySecurityHeaders(response);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|logo.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
