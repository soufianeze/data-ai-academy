import { NextResponse, type NextRequest } from "next/server";

const COOKIE = "academy_token";

/**
 * Redirige vers la connexion si aucune session n'est présente.
 * Ce n'est qu'un confort de navigation : chaque appel à l'API vérifie lui-même le jeton et le rôle.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.get(COOKIE)?.value) return NextResponse.next();
  const url = new URL("/connexion", request.url);
  url.searchParams.set("suivant", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/tableau-de-bord/:path*",
    "/programme/:path*",
    "/modules/:path*",
    "/chapitres/:path*",
    "/projets/:path*",
    "/profil/:path*",
    "/admin/:path*",
  ],
};
