import type { Content, ManagedProduct, Settings } from "@/lib/content-schema";

export const MAX_CATALOG_DIVIDERS = 100;
export const MAX_CATALOG_DIVIDER_TITLE_LENGTH = 120;

type CatalogDivider = Settings["catalogDividers"][number];
type CatalogRow =
  | { kind: "product"; product: ManagedProduct; productIndex: number }
  | { kind: "divider"; divider: CatalogDivider };

export function catalogRows({ products, settings }: Content): CatalogRow[] {
  const dividersByPosition = new Map<number, CatalogRow[]>();
  for (const divider of settings.catalogDividers) {
    const position = Math.min(divider.position, products.length);
    const rows = dividersByPosition.get(position);
    const row = { kind: "divider", divider } as const;
    if (rows) rows.push(row);
    else dividersByPosition.set(position, [row]);
  }

  const rows = products.flatMap<CatalogRow>((product, productIndex) => [
    ...(dividersByPosition.get(productIndex) ?? []),
    { kind: "product", product, productIndex },
  ]);
  return rows.concat(dividersByPosition.get(products.length) ?? []);
}

export function moveCatalogRow(content: Content, index: number, direction: number): Content {
  const rows = catalogRows(content);
  const target = index + direction;
  if (!rows[index] || !rows[target]) return content;
  [rows[index], rows[target]] = [rows[target], rows[index]];

  const products: ManagedProduct[] = [];
  const catalogDividers: CatalogDivider[] = [];
  for (const row of rows) {
    if (row.kind === "product") products.push(row.product);
    else catalogDividers.push({ ...row.divider, position: products.length });
  }

  return { ...content, products, settings: { ...content.settings, catalogDividers } };
}
