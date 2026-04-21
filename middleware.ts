import { NextResponse, type NextRequest } from "next/server";
import {
  AUTH_COOKIE_NAME,
  LOGIN_API_PATH,
  LOGIN_PATH,
  constantTimeEqual,
} from "@/lib/auth/constants";

/**
 * Token-gate estático.
 *
 * Policy:
 * - ACCESS_TOKEN **no seteado** (env ausente): middleware es no-op. Dev local.
 * - ACCESS_TOKEN **seteado pero vacío**: fail-closed (500). Catch para el
 *   caso "borré el valor pero dejé la env" — nunca silencioso.
 * - ACCESS_TOKEN **seteado con valor**: todas las rutas (menos /login y el
 *   POST handler) requieren cookie válida. Sin cookie:
 *     - HTML / RSC → redirect a /login?next=<original>
 *     - API / route handlers → 401 JSON
 *
 * El bootstrap es POST-only (form en /login). NO aceptamos el token en
 * query-param: Vercel loguea la URL entera y leakearíamos el secreto.
 *
 * Reemplazar por auth real (Clerk, Auth0) cuando haya multi-user.
 */

const PUBLIC_PATHS = [
  /^\/_next\//,
  /^\/favicon\.ico$/,
  /^\/robots\.txt$/,
  /\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|otf)$/,
];

function isPublicAsset(pathname: string): boolean {
  return PUBLIC_PATHS.some((re) => re.test(pathname));
}

function isAuthEndpoint(pathname: string): boolean {
  return pathname === LOGIN_PATH || pathname === LOGIN_API_PATH;
}

function isApiPath(pathname: string): boolean {
  return pathname.startsWith("/api/");
}

export function middleware(req: NextRequest) {
  const raw = process.env.ACCESS_TOKEN;
  // Set-but-empty: fail closed para no dar falsa sensación de seguridad.
  if (raw !== undefined && raw.trim() === "") {
    return new NextResponse(
      "Misconfigurado: ACCESS_TOKEN está seteado vacío. Dejá la env sin definir para dev o poneleun valor real.",
      { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  }

  const required = raw?.trim();
  if (!required) {
    // No hay token configurado → sin gate. Modo dev.
    return NextResponse.next();
  }

  const { pathname, search } = req.nextUrl;
  if (isPublicAsset(pathname) || isAuthEndpoint(pathname)) {
    return NextResponse.next();
  }

  const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value ?? "";
  if (cookieToken && constantTimeEqual(cookieToken, required)) {
    return NextResponse.next();
  }

  // Sin auth: API responde 401 JSON, UI redirige a /login.
  if (isApiPath(pathname)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = LOGIN_PATH;
  loginUrl.search = "";
  // `next` es una path + query. NO incluye el host. Safe de reflectar.
  loginUrl.searchParams.set("next", pathname + search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // NOTA: /api/* queda intencionalmente gated. Si agregás webhooks o
  // healthchecks públicos, excluilos acá explícitamente.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
