import { getTranslations, setRequestLocale } from "next-intl/server";
import { Studio } from "@/components/design/Studio";

export async function generateMetadata({ params }: PageProps<"/[locale]/design">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "studio" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function DesignPage({ params }: PageProps<"/[locale]/design">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <Studio />;
}
