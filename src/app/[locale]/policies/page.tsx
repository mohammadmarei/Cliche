import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { Link } from "@/i18n/navigation";

const SECTIONS = ["shipping", "returns", "payment", "points", "privacy", "contact"] as const;

export async function generateMetadata({ params }: PageProps<"/[locale]/policies">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "policies" });
  return { title: t("title") };
}

export default async function PoliciesPage({ params }: PageProps<"/[locale]/policies">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("policies");
  const tn = await getTranslations("nav");
  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} subtitle={t("updated")} />
      <section className="wrap grid gap-10 pb-10 lg:grid-cols-[220px_1fr]">
        <nav className="hidden h-fit lg:sticky lg:top-28 lg:block">
          <ol className="grid gap-1 text-sm">
            {SECTIONS.map((s, i) => (
              <li key={s}><a href={`#${s}`} className="flex gap-3 rounded-xl px-3 py-2 text-ink/70 transition hover:bg-chalk hover:text-ink"><span className="text-mute" dir="ltr">{i + 1}.</span>{t(`${s}.title`)}</a></li>
            ))}
          </ol>
          <Link href="/track" className="btn btn-sun mt-6 w-full !py-3 text-sm">{tn("track")}</Link>
        </nav>
        <div className="grid gap-5">
          {SECTIONS.map((s, i) => (
            <article key={s} id={s} className="scroll-mt-28 rounded-3xl border border-ink/10 p-6 sm:p-8">
              <h2 className="display flex items-baseline gap-3 text-2xl"><span className="text-base text-mute" dir="ltr">{i + 1}.</span>{t(`${s}.title`)}</h2>
              <ul className="mt-4 grid gap-2.5 text-ink/75">
                {t(`${s}.text`).split("\n").map((line, j) => (
                  <li key={j} className="flex gap-3 leading-relaxed"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sun ring-1 ring-ink/70" />{line}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
