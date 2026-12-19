import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Logo } from "./Logo";
import { LangSwitcher } from "./LangSwitcher";

export function Footer() {
  const t = useTranslations("footer");
  const nav = useTranslations("nav");
  const social = [
    { href: "https://www.instagram.com/cliche_ps/", label: "Instagram" },
    { href: "https://www.facebook.com/clicheps", label: "Facebook" },
    { href: "https://wa.me/970592122542", label: "WhatsApp" },
  ];
  const head = "mb-4 text-sm font-semibold text-paper";
  const link = "text-sm text-paper/60 transition hover:text-sun";

  return (
    <footer className="mt-28 bg-ink text-paper print:hidden">
      {/* Newsletter strip */}
      <div className="border-b border-paper/10">
        <div className="wrap flex flex-col gap-6 py-12 md:flex-row md:items-center md:justify-between">
          <h3 className="display text-2xl sm:text-3xl">{t("newsTitle")}</h3>
          <form className="flex w-full max-w-md overflow-hidden rounded-full bg-paper/10 p-1.5 focus-within:ring-1 focus-within:ring-sun">
            <input type="email" required placeholder={t("newsPlaceholder")} className="min-w-0 flex-1 bg-transparent px-4 text-sm outline-none placeholder:text-paper/40" />
            <button type="submit" className="rounded-full bg-sun px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-paper">{t("newsCta")}</button>
          </form>
        </div>
      </div>

      {/* Columns */}
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Logo className="h-12 w-auto" />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-paper/60">{t("about")}</p>
        </div>
        <div>
          <p className={head}>{t("explore")}</p>
          <ul className="space-y-2.5">
            {(["shop", "design", "tryon", "play", "recycle", "secondhand", "account"] as const).map((k) => (
              <li key={k}><Link href={`/${k}`} className={link}>{nav(k)}</Link></li>
            ))}
            <li><Link href="/track" className={link}>{t("track")}</Link></li>
            <li><Link href="/policies" className={link}>{t("policies")}</Link></li>
          </ul>
        </div>
        <div>
          <p className={head}>{t("visit")}</p>
          <p className="text-sm leading-relaxed text-paper/60">{t("address")}</p>
          <a href="mailto:cliche.ps@gmail.com" className={`${link} mt-3 block`}>cliche.ps@gmail.com</a>
          <a href="tel:+970592122542" className={`${link} mt-1 block`} dir="ltr">+970 59 212 2542</a>
        </div>
        <div>
          <p className={head}>{t("follow")}</p>
          <ul className="space-y-2.5">
            {social.map((s) => (
              <li key={s.label}><a href={s.href} target="_blank" rel="noreferrer" className={link}>{s.label}</a></li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-paper/10">
        <div className="wrap flex flex-col items-center justify-between gap-4 py-6 text-xs text-paper/45 sm:flex-row">
          <span>© {new Date().getFullYear()} Cliché · {t("rights")}</span>
          <LangSwitcher tone="dark" up />
        </div>
      </div>
    </footer>
  );
}
