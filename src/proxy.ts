import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isConfigured } from "@/lib/config";

const PUBLIC_PREFIXES = [
  "/login",
  "/auth",
  "/manifest.webmanifest",
  // The browser fetches this with no session cookie. Redirect it to /login and
  // registration fails silently, taking every push notification with it.
  "/sw.js",
  // Design review with sample data. No session, and no database to have one.
  "/preview",
];

export async function proxy(request: NextRequest) {
  // Nothing works without Supabase, and the silent version of this failure is
  // a login page that does nothing. Say so instead.
  if (!isConfigured()) {
    const path = request.nextUrl.pathname;
    // /preview needs no backend, so an unconfigured app can still be reviewed.
    if (path === "/setup" || path.startsWith("/preview")) {
      return NextResponse.next();
    }
    const url = request.nextUrl.clone();
    url.pathname = "/setup";
    url.search = "";
    return NextResponse.redirect(url);
  }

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
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // Refreshes an expiring token and writes the new cookies onto `response`.
  // Must run before any redirect, or the refreshed session is thrown away.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PREFIXES.some((p) => path.startsWith(p));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    // Come back to where they were headed once they are through the door.
    if (path !== "/") url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if (user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/list";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets, the generated icons and the service
    // worker.
    "/((?!_next/static|_next/image|icon|icon-maskable|apple-icon|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
