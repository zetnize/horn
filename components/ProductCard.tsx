"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  formatPrice, formatShipping, isAvailableInSize, isSoldOut, PRODUCT_SIZES, type Product, type Size,
} from "@/data/products";
import { Icon } from "./Icons";
import { RestockDialog } from "./RestockDialog";

const placeholder = "/assets/product-placeholder.svg";

export function ProductCard({ product }: { product: Product }) {
  const track = useRef<HTMLAnchorElement>(null);
  const [active, setActive] = useState(0);
  const [notification, setNotification] = useState<{ size?: Size } | null>(null);
  const soldOut = isSoldOut(product);
  const images = product.images.length ? product.images : [placeholder];
  const sizes = PRODUCT_SIZES.filter((size) => product.sizes.includes(size));
  const href = `/product/${product.slug}`;

  function showPhoto(index: number) {
    const node = track.current;
    if (node) node.scrollTo({ left: index * node.clientWidth });
  }

  return (
    <article className="product-card" data-sold-out={soldOut || undefined}>
      <div className="card-gallery">
        <Link
          ref={track}
          className="card-track slider-track"
          href={href}
          aria-label={`${product.name}, фото ${active + 1} из ${images.length}`}
          onScroll={(event) => {
            const node = event.currentTarget;
            setActive(Math.round(node.scrollLeft / node.clientWidth));
          }}
          onKeyDown={(event) => {
            if (images.length < 2) return;
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              showPhoto(active + (event.key === "ArrowRight" ? 1 : -1));
            }
          }}
        >
          {images.map((src, index) => (
            <div className="slide card-frame" key={index}>
              <Image
                src={src}
                alt={`${product.name}, ${product.color}, фото ${index + 1}`}
                width={500}
                height={700}
                sizes="(min-width: 1024px) min(26vw, 457px), (max-width: 767px) 50vw, 215px"
                draggable={false}
              />
            </div>
          ))}
        </Link>
        {soldOut && <span className="card-sold-out">Нет в наличии</span>}
        {images.length > 1 && (
          <>
            <div className="card-indicator" aria-hidden="true">
              {images.map((_, index) => <span key={index} className={active === index ? "active" : undefined} />)}
            </div>
            {(["left", "right"] as const).map((direction) => {
              const previous = direction === "left";
              return (
                <button
                  key={direction}
                  type="button"
                  className={`card-arrow card-arrow-${direction}`}
                  aria-label={previous ? "Предыдущее фото" : "Следующее фото"}
                  disabled={previous ? active === 0 : active === images.length - 1}
                  onClick={() => showPhoto(active + (previous ? -1 : 1))}
                >
                  <Icon name={direction} />
                </button>
              );
            })}
          </>
        )}
      </div>
      <div className="card-copy">
        <h3><Link href={href}>{product.name}</Link></h3>
        <p className="price">{formatPrice(product.price)}</p>
        {soldOut ? (
          <button
            type="button"
            className="button card-notify"
            aria-haspopup="dialog"
            onClick={() => setNotification({})}
          >
            Уведомить о поступлении
          </button>
        ) : (
          <>
            <ul className="card-sizes" aria-label="Размеры">
              {sizes.map((size) => (
                <li key={size}>
                  {isAvailableInSize(product, size) ? size : (
                    <button
                      type="button"
                      className="size-unavailable"
                      aria-label={`Размер ${size} — нет в наличии. Уведомить о поступлении`}
                      aria-haspopup="dialog"
                      onClick={() => setNotification({ size })}
                    >
                      <s>{size}</s>
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="card-shipping">{formatShipping(product)}</p>
          </>
        )}
      </div>
      {notification && (
        <RestockDialog product={product} size={notification.size} onDismiss={() => setNotification(null)} />
      )}
    </article>
  );
}
