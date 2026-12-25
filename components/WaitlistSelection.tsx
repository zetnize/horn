"use client";

import { useState } from "react";
import { isAvailableInSize, PRODUCT_SIZES, type Product, type Size } from "@/data/products";
import type { FieldErrors } from "@/lib/validation";
import { useContent } from "./ContentProvider";

export function WaitlistSelection({ restock, initialSize, errors, onChange }: {
  restock?: Product;
  initialSize?: Size;
  errors: FieldErrors;
  onChange: () => void;
}) {
  const { products } = useContent();
  const [model, setModel] = useState("");
  const [slug, setSlug] = useState("");
  const variants = products.filter((p) => p.name === model);
  const variant = restock ?? variants.find((p) => p.slug === slug);
  const sizes = variant ? PRODUCT_SIZES.filter((size) =>
    variant.sizes.includes(size) && (!restock || !isAvailableInSize(variant, size)),
  ) : [];
  const selectedSize = sizes.length === 1 ? sizes[0] : initialSize;

  return (
    <>
      {restock ? (
        <input type="hidden" name="productSlug" value={restock.slug} />
      ) : (
        <div className="field">
          <label htmlFor="waitlist-model">Модель</label>
          <select
            id="waitlist-model"
            value={model}
            onChange={(event) => {
              const next = event.target.value;
              const colors = products.filter((p) => p.name === next);
              setModel(next);
              setSlug(colors.length === 1 ? colors[0].slug : "");
              onChange();
            }}
          >
            <option value="">Общий лист ожидания</option>
            {[...new Set(products.map((p) => p.name))].map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
      )}
      {model && (
        <div className="field">
          <label htmlFor="waitlist-color">Цвет</label>
          <select
            id="waitlist-color"
            name="productSlug"
            value={slug}
            required
            aria-invalid={!!errors.productSlug}
            aria-describedby={errors.productSlug ? "waitlist-color-error" : undefined}
            onChange={(event) => {
              setSlug(event.target.value);
              onChange();
            }}
          >
            <option value="">Выберите цвет</option>
            {variants.map((p) => <option key={p.slug} value={p.slug}>{p.color}</option>)}
          </select>
          {errors.productSlug && <p id="waitlist-color-error" role="alert" className="field-error">{errors.productSlug[0]}</p>}
        </div>
      )}
      {variant && (
        <div className="field" key={variant.slug}>
          <label htmlFor="waitlist-size">Размер</label>
          <select
            id="waitlist-size"
            name="size"
            required
            defaultValue={selectedSize ?? ""}
            aria-invalid={!!errors.size}
            aria-describedby={errors.size ? "waitlist-size-error" : undefined}
            onChange={onChange}
          >
            <option value="">Выберите размер</option>
            {sizes.map((size) => <option key={size}>{size}</option>)}
          </select>
          {errors.size && <p id="waitlist-size-error" role="alert" className="field-error">{errors.size[0]}</p>}
        </div>
      )}
    </>
  );
}
