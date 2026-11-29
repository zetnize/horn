import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readContent } from "@/lib/server/content";
async function getProduct(slug: string) {
  return (await readContent()).products.find(
    (p) => p.slug === slug && !p.hidden,
  );
}
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Slider } from "@/components/Slider";
import { ProductDetails } from "@/components/ProductDetails";
import { Accordion } from "@/components/Accordion";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: "Товар не найден" };
  return {
    title: product.name,
    description: product.description,
    openGraph: {
      title: product.name,
      description: product.description,
      locale: "ru_RU",
      type: "website",
    },
  };
}
export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  return (
    <>
      <Header />
      <main id="main">
        <div className="product-layout">
          <Slider images={product.images} name={product.name} />
          <div className="product-sidebar">
            <ProductDetails product={product} />
            <Accordion
              className="product-accordions container"
              items={[
                {
                  title: "Инфо",
                  content: (
                    <>
                      <h3>ДЕТАЛИ</h3>
                      <p>{product.description}</p>
                    </>
                  ),
                },
                { title: "Доставка", content: <p>{product.delivery}</p> },
                { title: "Состав и уход", content: <p>{product.care}</p> },
              ]}
            />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
