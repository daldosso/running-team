import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { auditLogs, organizationMembers, users } from "@/lib/db/schema";
import { createSessionCookie } from "@/lib/auth";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

function geoHeader(request: Request, ...names: string[]) {
  for (const name of names) {
    const value = request.headers.get(name)?.trim();
    if (!value) continue;
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

async function logLogin(request: Request, username: string | null, result: string, user?: {
  id: string;
  organizationId: string;
}) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ipAddress = forwardedFor?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")
    || null;

  try {
    await db.insert(auditLogs).values({
      userId: user?.id ?? null,
      organizationId: user?.organizationId ?? null,
      username,
      method: "POST",
      path: "/api/auth/login",
      ipAddress,
      city: geoHeader(request, "x-vercel-ip-city", "cf-ipcity"),
      region: geoHeader(request, "x-vercel-ip-country-region", "cf-region"),
      country: geoHeader(request, "x-vercel-ip-country", "cf-ipcountry"),
      latitude: geoHeader(request, "x-vercel-ip-latitude", "cf-iplatitude"),
      longitude: geoHeader(request, "x-vercel-ip-longitude", "cf-iplongitude"),
      userAgent: request.headers.get("user-agent"),
      result,
    });
  } catch (error) {
    console.error("Impossibile registrare il login nel log audit", error);
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { email?: string; password?: string }
    | null;

  const email = body?.email?.trim().toLowerCase();
  const password = body?.password ?? "";

  if (!email || !password) {
    await logLogin(request, email || null, "missing_credentials");
    return NextResponse.json(
      { error: "Email e password obbligatorie" },
      { status: 400 }
    );
  }

  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user?.passwordHash) {
    await logLogin(request, email, "invalid_credentials");
    return NextResponse.json({ error: "Credenziali non valide" }, { status: 401 });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    await logLogin(request, email, "invalid_credentials");
    return NextResponse.json({ error: "Credenziali non valide" }, { status: 401 });
  }

  // assicura che esista la membership sull'org di default
  const existing = await db
    .select({ id: organizationMembers.id })
    .from(organizationMembers)
    .where(eq(organizationMembers.userId, user.id))
    .limit(1);
  if (existing.length === 0) {
    await db.insert(organizationMembers).values({
      organizationId: user.organizationId,
      userId: user.id,
      role: user.role,
    });
  }

  await createSessionCookie({
    userId: user.id,
    orgId: user.organizationId,
    role: user.role,
  });

  await logLogin(request, user.email, "success", user);

  // mantiene compatibilità col vecchio metodo org-context
  const cookieStore = await cookies();
  cookieStore.set("running-team-org-id", user.organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return NextResponse.json({ ok: true });
}

