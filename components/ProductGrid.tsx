import { catalogRows } from "@/lib/catalog-layout";
import type { Content } from "@/lib/content-schema";
import { ProductCard } from "./ProductCard";

export function ProductGrid({ content }: { content: Content }) {
  const rows = catalogRows(content).filter((row) => row.kind === "divider" || !row.product.hidden);

  return (
    <div className="product-grid">
      {rows.map((row, index) =>
        row.kind === "product" ? (
          <ProductCard product={row.product} key={row.product.slug} />
        ) : rows[index + 1]?.kind === "product" ? (
          <h3 className="catalog-divider" key={row.divider.id}>{row.divider.title}</h3>
        ) : null,
      )}
    </div>
  );
}
