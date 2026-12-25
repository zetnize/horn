"use client";

import dynamic from "next/dynamic";
import type { Product, Size } from "@/data/products";
import { Dialog } from "./Dialog";
import { Icon } from "./Icons";

const RequestForm = dynamic(() => import("./RequestForm").then((mod) => mod.RequestForm), {
  loading: () => <p role="status">Загрузка формы…</p>,
});

export function RestockDialog({ product, size, onDismiss }: {
  product: Product;
  size?: Size;
  onDismiss: () => void;
}) {
  return (
    <Dialog labelId="restock-title" className="restock-dialog" onDismiss={onDismiss}>
      <div className="dialog-heading">
        <h2 id="restock-title">Уведомить о поступлении</h2>
        <button type="button" className="icon-button" aria-label="Закрыть форму" onClick={onDismiss}>
          <Icon name="close" />
        </button>
      </div>
      <RequestForm mode="waitlist" restockProduct={product} initialSize={size} embedded />
    </Dialog>
  );
}
