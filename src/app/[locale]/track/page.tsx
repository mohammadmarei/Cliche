import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { TrackOrder } from "@/components/track/TrackOrder";

export async function generateMetadata({ params }: PageProps<"/[locale]/track">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "track" });
  return { title: t("title") };
}

export default async function TrackPage({ params, searchParams }: PageProps<"/[locale]/track">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations("track");
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} subtitle={t("subtitle")} />
      <TrackOrder initialCode={one(sp.code)} initialContact={one(sp.contact)} />
    </>
  );
}
