import test from "node:test";
import assert from "node:assert/strict";
import { contentSchema, productSchema } from "../lib/content-schema.ts";
import { catalogRows, moveCatalogRow } from "../lib/catalog-layout.ts";
import { parseCart } from "../lib/cart-store.ts";
import { itemSchema } from "../lib/validation.ts";
import { defaultContent } from "../data/content-defaults.ts";
import { formatShipping, isAvailableInSize, isSoldOut } from "../data/products.ts";

test("stored stock distinguishes missing, sold out and available sizes", () => {
  const product = { ...defaultContent.products[0], sizes: ["S", "M"], soldOutSizes: ["S"] };
  const saved = productSchema.parse(JSON.parse(JSON.stringify(product)));
  assert.equal(isAvailableInSize(saved, "S"), false);
  assert.equal(isAvailableInSize(saved, "M"), true);
  assert.equal(isAvailableInSize(saved, "XL"), false);
  assert.equal(isSoldOut(saved), false);
  assert.equal(isSoldOut({ ...saved, soldOut: true }), true);
  assert.equal(isSoldOut({ ...saved, soldOutSizes: ["S", "M"] }), true);
  for (const soldOutSizes of [["S", "S"], ["XL"]]) {
    assert.equal(productSchema.safeParse({ ...saved, soldOutSizes }).success, false);
  }
});

test("sold out is reversible, independent of visibility, and applies to all sizes", () => {
  const legacy = productSchema.parse(defaultContent.products[0]);
  const soldOut = productSchema.parse({ ...legacy, soldOut: true });
  const restored = productSchema.parse({ ...soldOut, soldOut: false });
  assert.equal(soldOut.hidden, false);
  assert.deepEqual(restored.sizes, legacy.sizes);
  for (const size of legacy.sizes) {
    assert.equal(isAvailableInSize(legacy, size), true);
    assert.equal(isAvailableInSize(soldOut, size), false);
    assert.equal(isAvailableInSize(restored, size), true);
  }
});

test("catalog and preorder support XXL with the new product types", () => {
  const item = { slug: "new-product", size: "XXL", qty: 1 };
  assert.deepEqual(parseCart([item]), [item]);
  assert.deepEqual(itemSchema.parse(item), item);
  for (const type of ["trousers", "shirt", "cap"]) {
    const product = {
      slug: item.slug, name: "Товар", price: 4980, color: "Чёрный",
      sizes: ["XS", "S", "M", "L", "XL", "XXL"], type, shipping: "3–5 дней",
      images: ["/assets/product-placeholder.svg"], description: "Описание",
      delivery: "Доставка", care: "Уход", hidden: false,
    };
    assert.deepEqual(productSchema.parse(product), product);
  }
});

test("shipping displays legacy durations and replaces the full line with saved custom text", () => {
  const legacy = productSchema.parse({ ...defaultContent.products[0], shipping: "3–5 дней" });
  assert.equal(formatShipping(legacy), "Срок отправки: 3–5 дней");
  const edited = productSchema.parse({ ...legacy, shippingText: "  Отправим через неделю  " });
  assert.equal(formatShipping(edited), "Отправим через неделю");
  assert.equal(productSchema.safeParse({ ...legacy, shippingText: " " }).success, false);
});

test("catalog dividers move across products and persist without changing their order", () => {
  const initial = structuredClone(defaultContent);
  const slugs = initial.products.map((product) => product.slug);
  assert.equal(catalogRows(initial)[2].kind, "divider");
  const raised = moveCatalogRow(initial, 2, -1);
  assert.equal(raised.settings.catalogDividers[0].position, 1);
  assert.deepEqual(raised.products.map((product) => product.slug), slugs);
  assert.deepEqual(moveCatalogRow(raised, 1, 1), initial);

  const movedProduct = moveCatalogRow(initial, 3, -1);
  assert.equal(movedProduct.settings.catalogDividers[0].position, 3);
  assert.deepEqual(movedProduct.products.map((product) => product.slug), slugs);
  assert.equal(catalogRows(contentSchema.parse(JSON.parse(JSON.stringify(movedProduct))))[3].kind, "divider");
});

test("legacy catalog settings and intentionally removed dividers remain valid", () => {
  const { catalogDividers, ...legacy } = defaultContent.settings;
  assert.deepEqual(contentSchema.parse({ ...defaultContent, settings: legacy }).settings.catalogDividers, []);
  const duplicate = { ...legacy, catalogDividers: [...catalogDividers, ...catalogDividers] };
  assert.equal(contentSchema.safeParse({ ...defaultContent, settings: duplicate }).success, false);
  assert.equal(catalogRows({ ...defaultContent, settings: { ...legacy, catalogDividers: [] } }).length, defaultContent.products.length);
});
