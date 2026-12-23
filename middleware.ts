import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Routes that require a signed-in user. /admin handles its own sign-in. */
const PROTECTED = ["/dashboard", "/onboarding", "/enroll", "/reset-password", "/classes"];

/** Routes a signed-in user should not see. */
// /forgot-password stays open to signed-in users so a reset can always be requested.
const AUTH_ONLY = ["/student", "/login", "/signup"];

/** Each area has its own sign-in page. */
function signInPathFor(pathname: string) {
  if (pathname.startsWith("/admin")) return "/admin";
  if (pathname.startsWith("/dashboard/faculty")) return "/faculty";
  return "/student";
}

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Refreshes the auth cookie (must run before any redirect decision) and
  // verifies the JWT locally with the project's ES256 key — no round trip to
  // Supabase Auth on every click.
  const { data: auth } = await supabase.auth.getClaims();
  const user = auth?.claims?.sub ? { id: auth.claims.sub } : null;

  const { pathname, search } = request.nextUrl;

  // Admin sub-pages fall back to /admin, which shows the admin sign-in form.
  if (!user && pathname.startsWith("/admin/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!user && PROTECTED.some((p) => pathname.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = signInPathFor(pathname);
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (user && AUTH_ONLY.some((p) => pathname.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and image optimisation.
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|.*\\.(?:webp|png|jpg|jpeg|svg|gif|ico)$).*)",
  ],
};
