"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { formatPrice, formatShipping, PRODUCT_SIZES, type Product } from "@/data/products";
import { Icon } from "./Icons";
import { Dialog } from "./Dialog";

const placeholder = "/assets/product-placeholder.svg";
const RequestForm = dynamic(() => import("./RequestForm").then((mod) => mod.RequestForm), {
  loading: () => <p role="status">Загрузка формы…</p>,
});

export function ProductCard({ product }: { product: Product }) {
  const track = useRef<HTMLAnchorElement>(null);
  const [active, setActive] = useState(0);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const images = product.images.length ? product.images : [placeholder];
  const sizes = PRODUCT_SIZES.filter((size) => product.sizes.includes(size));
  const href = `/product/${product.slug}`;

  function showPhoto(index: number) {
    const node = track.current;
    if (node) node.scrollTo({ left: index * node.clientWidth });
  }

  return (
    <article className="product-card" data-sold-out={product.soldOut || undefined}>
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
        {product.soldOut && <span className="card-sold-out">Нет в наличии</span>}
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
        {product.soldOut ? (
          <button
            type="button"
            className="button card-notify"
            aria-haspopup="dialog"
            onClick={() => setNotifyOpen(true)}
          >
            Уведомить о поступлении
          </button>
        ) : (
          <>
            <ul className="card-sizes" aria-label="Доступные размеры">
              {sizes.map((size) => <li key={size}>{size}</li>)}
            </ul>
            <p className="card-shipping">{formatShipping(product)}</p>
          </>
        )}
      </div>
      {product.soldOut && notifyOpen && (
        <Dialog labelId="restock-title" className="restock-dialog" onDismiss={() => setNotifyOpen(false)}>
          <div className="dialog-heading">
            <h2 id="restock-title">Уведомить о поступлении</h2>
            <button
              type="button"
              className="icon-button"
              aria-label="Закрыть форму"
              onClick={() => setNotifyOpen(false)}
            >
              <Icon name="close" />
            </button>
          </div>
          <RequestForm mode="waitlist" productSlug={product.slug} embedded />
        </Dialog>
      )}
    </article>
  );
}
