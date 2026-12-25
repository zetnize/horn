"use client";
import { useId } from "react";
import { isAvailableInSize, type Product, type Size } from "@/data/products";
export function SizeChips({
  product,
  value,
  onChange,
  invalid,
}: {
  product: Product;
  value: Size | null;
  onChange: (size: Size) => void;
  invalid: boolean;
}) {
  const id = useId();
  return (
    <fieldset
      className={`size-fieldset ${invalid ? "invalid" : ""}`}
      aria-describedby={invalid ? `${id}-error` : undefined}
    >
      <legend>РАЗМЕР:</legend>
      <div className="size-chips" role="radiogroup" aria-label="Размер">
        {product.sizes.map((size) => (
          <label className="size-chip" key={size}>
            <input
              type="radio"
              name={id}
              value={size}
              checked={value === size}
              onChange={() => onChange(size)}
            />
            {isAvailableInSize(product, size) ? <span>{size}</span> : (
              <span className="size-unavailable"><s>{size}</s><small className="sr-only"> — нет в наличии</small></span>
            )}
          </label>
        ))}
      </div>
      {invalid ? (
        <p role="alert" className="field-error" id={`${id}-error`}>
          Выберите размер
        </p>
      ) : null}
    </fieldset>
  );
}
