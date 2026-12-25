import type { Metadata } from "next";
import { RequestForm } from "@/components/RequestForm";
import { Footer } from "@/components/Footer";
export const metadata: Metadata = {
  title: "Лист ожидания",
  description: "Узнайте первыми о старте продаж новой коллекции NORTHIA.",
};
export default async function WaitlistPage({ searchParams }: PageProps<"/waitlist">) {
  const { product } = await searchParams;
  return (
    <RequestForm
      mode="waitlist"
      productSlug={typeof product === "string" ? product : undefined}
      footer={<Footer desktopOnly />}
    />
  );
}
