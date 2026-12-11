import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { locales, type Locale } from "./i18n/config";

const intl = createMiddleware(routing);

// Country (ISO 3166-1 alpha-2) → site language. Anything not listed gets English.
const BY_COUNTRY: Record<string, Locale> = {};
const assign = (loc: Locale, codes: string) => codes.split(" ").forEach((c) => (BY_COUNTRY[c] = loc));
assign("ar", "PS IL JO LB SY IQ SA AE QA KW BH OM YE EG LY TN DZ MA SD MR SO DJ KM");
assign("es", "ES MX AR CO CL PE VE EC GT CU BO DO HN PY SV NI CR PA UY PR GQ");
assign("fr", "FR MC BE LU SN CI ML BF NE TD GN BJ TG CM GA CG CD CF MG HT");
assign("ru", "RU BY KZ KG");
assign("zh", "CN TW HK MO");

/** Best locale for a first visit: hosting geo header first, then the browser's languages, else English. */
/** Visitor's country code from the hosting platform (Netlify, Vercel or Cloudflare). */
function countryOf(req: NextRequest): string {
  const h = req.headers;
  const direct = h.get("x-country") || h.get("x-vercel-ip-country") || h.get("cf-ipcountry");
  if (direct) return direct.toUpperCase();
  const nf = h.get("x-nf-geo"); // Netlify: base64-encoded JSON { country: { code } }
  if (nf) {
    try {
      return String(JSON.parse(atob(nf))?.country?.code || "").toUpperCase();
    } catch {}
  }
  return "";
}

function detect(req: NextRequest): Locale {
  const country = countryOf(req);
  if (country && BY_COUNTRY[country]) return BY_COUNTRY[country];
  if (country) return "en";
  const accepted = (req.headers.get("accept-language") || "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  const hit = accepted.find((a) => (locales as readonly string[]).includes(a.lang));
  return (hit?.lang as Locale) ?? "en";
}

export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const first = pathname.split("/")[1];
  const hasLocale = (locales as readonly string[]).includes(first);
  // A visitor who already picked a language keeps it (next-intl stores it in this cookie).
  const chosen = req.cookies.get("NEXT_LOCALE")?.value;
  if (!hasLocale && !(chosen && (locales as readonly string[]).includes(chosen))) {
    const url = req.nextUrl.clone();
    url.pathname = `/${detect(req)}${pathname === "/" ? "" : pathname}`;
    url.search = search;
    return NextResponse.redirect(url);
  }
  return intl(req);
}

export const config = {
  // Skip API routes, Next internals and files with an extension
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
