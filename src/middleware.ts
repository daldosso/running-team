import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";

const SESSION_COOKIE = "running-team-session";

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  return new TextEncoder().encode(secret);
}

async function hasValidSession(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  const secret = getSecret();
  if (!secret) return false;
  try {
    await jwtVerify(token, secret);
    return true;
  } catch {
    return false;
  }
}

async function logRequest(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  let userId: string | null = null;
  let organizationId: string | null = null;
  const secret = getSecret();
  if (token && secret) {
    try {
      const { payload } = await jwtVerify(token, secret);
      if (typeof payload.userId === "string") userId = payload.userId;
      if (typeof payload.orgId === "string") organizationId = payload.orgId;
    } catch {
      // Le richieste con cookie assente o non valido restano registrabili come anonime.
    }
  }

  const forwardedFor = req.headers.get("x-forwarded-for");
  const ipAddress = forwardedFor?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip")
    || null;

  try {
    await db.insert(auditLogs).values({
      userId,
      organizationId,
      method: req.method,
      path: req.nextUrl.pathname,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });
  } catch (error) {
    // Un guasto al log non deve rendere indisponibile l'applicazione.
    console.error("Impossibile registrare la richiesta nel log audit", error);
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Assets statici esclusi dal registro per evitare rumore.
  if (pathname.match(/\.(png|jpg|jpeg|gif|svg|ico|webp)$/i)) {
    return NextResponse.next();
  }

  if (pathname !== "/api/auth/login") await logRequest(req);

  // Public routes
  if (
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/organizzazioni") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/seed") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/public") ||
    pathname === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  const ok = await hasValidSession(req);
  if (ok) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    /*
     * Run on all routes except static files.
     */
    "/((?!_next/static|_next/image).*)",
  ],
};

