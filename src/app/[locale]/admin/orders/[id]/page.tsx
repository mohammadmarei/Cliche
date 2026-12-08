import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrderSheet } from "@/components/admin/OrderSheet";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/orders/[id]">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin" });
  return { title: t("sheetTitle"), robots: { index: false } };
}

export default async function OrderSheetPage({ params }: PageProps<"/[locale]/admin/orders/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <OrderSheet id={id} />;
}
