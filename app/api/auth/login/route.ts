import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  AUTH_COOKIE_MAX_AGE,
  AUTH_COOKIE_NAME,
  LOGIN_PATH,
  constantTimeEqual,
} from "@/lib/auth/constants";

/**
 * POST /api/auth/login
 * Body (form-url-encoded o JSON): { token: string, next?: string }
 *
 * Valida token (constant-time) y setea cookie `ricerca_access` httpOnly.
 * `next` es una path redir; el middleware ignora valores no-relativos.
 */
export async function POST(req: NextRequest) {
  const required = process.env.ACCESS_TOKEN?.trim();
  if (!required) {
    return NextResponse.json(
      { error: "Auth desactivada en este entorno." },
      { status: 404 },
    );
  }

  let token = "";
  let next = "/";

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    token = typeof body.token === "string" ? body.token : "";
    next = typeof body.next === "string" ? body.next : "/";
  } else {
    const form = await req.formData();
    token = (form.get("token") as string) ?? "";
    next = (form.get("next") as string) ?? "/";
  }

  token = token.trim();
  if (!token) {
    return redirectBackToLogin(req, next, "missing");
  }

  if (!constantTimeEqual(token, required)) {
    return redirectBackToLogin(req, next, "invalid");
  }

  // Sólo permitimos paths relativos en `next`.
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  const target = req.nextUrl.clone();
  target.pathname = safeNext.split("?")[0] ?? "/";
  target.search = safeNext.includes("?") ? "?" + safeNext.split("?")[1] : "";

  const response = NextResponse.redirect(target, { status: 303 });
  response.cookies.set(AUTH_COOKIE_NAME, required, {
    httpOnly: true,
    secure: req.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_COOKIE_MAX_AGE,
  });
  return response;
}

function redirectBackToLogin(req: NextRequest, next: string, reason: string) {
  const url = req.nextUrl.clone();
  url.pathname = LOGIN_PATH;
  url.search = "";
  url.searchParams.set("error", reason);
  if (next && next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url, { status: 303 });
}
