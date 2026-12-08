import { getTranslations, setRequestLocale } from "next-intl/server";
import { Faq } from "@/components/ui/Faq";
import { ExploreMore } from "@/components/ui/ExploreMore";
import { PageHeader } from "@/components/ui/PageHeader";
import { Reveal } from "@/components/ui/Reveal";
import { Giveaways } from "@/components/secondhand/Giveaways";

export async function generateMetadata({ params }: PageProps<"/[locale]/secondhand">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "secondhand" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function SecondhandPage({ params }: PageProps<"/[locale]/secondhand">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("secondhand");
  const steps = [1, 2, 3].map((n) => ({ title: t(`step${n}Title`), text: t(`step${n}Text`) }));

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} />

      {/* Three-step strip */}
      <section className="wrap pb-12">
        <div className="grid overflow-hidden rounded-2xl border border-ink/10 sm:grid-cols-3">
          {steps.map((s, i) => (
            <Reveal key={i} delay={i * 0.07} className={`flex items-start gap-4 p-6 ${i > 0 ? "border-t border-ink/10 sm:border-s sm:border-t-0" : ""}`}>
              <span className={`display grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg ${i === 1 ? "bg-sun text-ink" : "bg-ink text-paper"}`} dir="ltr">{i + 1}</span>
              <span>
                <span className="block font-semibold">{s.title}</span>
                <span className="mt-1 block text-sm text-ink/60">{s.text}</span>
              </span>
            </Reveal>
          ))}
        </div>
      </section>

      <Giveaways />
      <Faq eyebrow={t("faqEyebrow")} title={t("faqTitle")} items={[1, 2, 3, 4].map((n) => ({ q: t(`faq${n}q`), a: t(`faq${n}a`) }))} />
      <ExploreMore current="secondhand" className="pb-20" />
    </>
  );
}
