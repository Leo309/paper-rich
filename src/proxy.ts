import { NextResponse, type NextRequest } from "next/server";
import { siteConfig } from "@/config/site";

const apex = new URL(siteConfig.url);

// Other hostnames that point at this site and should land on the main domain:
// www, and the previous site's address (old links and search results).
const ALIAS_HOSTS = new Set([`www.${apex.hostname}`, "realreturns.skynexdigital.com"]);

// Redirect aliases to paperrich.app, keeping the path *and* query string: a share link's query
// is the whole result, so dropping it would turn every such share into the empty form.
// (A next.config redirect with a host condition loses the query on Cloudflare/vinext.)
export function proxy(request: NextRequest) {
  if (!ALIAS_HOSTS.has(request.nextUrl.hostname)) return NextResponse.next();
  const target = new URL(request.nextUrl.pathname + request.nextUrl.search, apex);
  return NextResponse.redirect(target, 308);
}

export const config = {
  // Static files never need the check.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
