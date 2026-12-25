"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import {
  preorderSchema,
  waitlistSchema,
  type FieldErrors,
  type PreorderInput,
  type WaitlistInput,
} from "@/lib/validation";
import { Field, type FieldDefinition } from "./Field";
import { Button } from "./Button";
import { Header } from "./Header";
import { Success } from "./Success";
import { useContent } from "./ContentProvider";
import { useCart } from "./CartProvider";
import { PreorderSummary } from "./PreorderSummary";
import Link from "next/link";
import { CONSENT_VERSION } from "@/data/legal";
import { isAvailableInSize, type Product, type Size } from "@/data/products";
import { WaitlistSelection } from "./WaitlistSelection";
const preorderFields: FieldDefinition[] = [
  {
    name: "name",
    label: "ФИО",
    autoComplete: "name",
    maxLength: 150,
    required: true,
  },
  {
    name: "phone",
    label: "Номер телефона",
    type: "tel",
    autoComplete: "tel",
    maxLength: 40,
    required: true,
  },
  {
    name: "contact",
    label: "Контакт для связи (ник instagram / telegram)",
    maxLength: 150,
    required: true,
  },
  {
    name: "city",
    label: "Город / страна",
    autoComplete: "address-level2",
    maxLength: 100,
    required: true,
  },
  {
    name: "address",
    label: "Адрес пункта выдачи СДЭК",
    maxLength: 300,
    required: true,
  },
  { name: "comment", label: "Комментарий", maxLength: 2000, multiline: true },
];
const waitlistFields: FieldDefinition[] = [
  {
    name: "name",
    label: "Имя",
    autoComplete: "given-name",
    maxLength: 150,
    required: true,
  },
  preorderFields[2],
  { ...preorderFields[1], required: false },
  preorderFields[5],
];
export function RequestForm({ mode, footer, productSlug, restockProduct, initialSize, embedded = false }: {
  mode: "preorder" | "waitlist";
  footer?: ReactNode;
  productSlug?: string;
  restockProduct?: Product;
  initialSize?: Size;
  embedded?: boolean;
}) {
  const cart = useCart();
  const { settings, products } = useContent();
  const router = useRouter();
  const preorder = mode === "preorder";
  const restock = restockProduct ?? products.find((p) =>
    p.slug === productSlug && p.sizes.some((size) => !isAvailableInSize(p, size)),
  );
  const waitlistIntro = restock
    ? `${restock.name} · ${restock.color}. Оставьте имя и контакт, чтобы узнать, когда товар снова появится в наличии.`
    : settings.waitlistIntro;
  const canPreorder = cart.items.length > 0 && cart.items.every((item) =>
    products.some((product) => product.slug === item.slug && isAvailableInSize(product, item.size)),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [requestedProduct, setRequestedProduct] = useState(false);
  const [orderedSlugs, setOrderedSlugs] = useState<string[]>([]);
  const lock = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (success) confirmation.current?.focus();
  }, [success]);
  useEffect(() => {
    if (preorder && cart.ready && !canPreorder && !success)
      router.replace("/cart");
  }, [preorder, cart.ready, canPreorder, success, router]);
  function showErrors(fieldErrors: FieldErrors) {
    setErrors(fieldErrors);
    const name = Object.keys(fieldErrors)[0];
    const field = formRef.current?.elements.namedItem(name);
    if (field instanceof HTMLElement) field.focus();
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    setMessage("");
    setErrors({});
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = (preorder ? preorderSchema : waitlistSchema).safeParse({
      ...values,
      consent: values.consent === "on",
      consentVersion: CONSENT_VERSION,
      ...(preorder ? { items: cart.items } : {}),
      ...(restock ? { restock: true } : {}),
    });
    if (!parsed.success) {
      showErrors(z.flattenError<PreorderInput | WaitlistInput>(parsed.error).fieldErrors);
      return;
    }
    lock.current = true;
    setPending(true);
    const submittedSlugs = preorder ? cart.items.map((item) => item.slug) : [];
    try {
      const response = await fetch(`/api/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        if (response.status === 400 && result?.errors)
          showErrors(result.errors);
        setMessage(
          response.status === 429
            ? "Слишком много попыток. Попробуйте через несколько минут."
            : (result?.message ??
                "Не удалось отправить заявку. Попробуйте ещё раз."),
        );
        return;
      }
      setOrderedSlugs(submittedSlugs);
      setRequestedProduct(!!values.productSlug);
      setSuccess(true);
      if (preorder) cart.clear();
    } catch {
      setMessage(
        "Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.",
      );
    } finally {
      setPending(false);
      lock.current = false;
    }
  }
  if (success && embedded)
    return (
      <p role="status" tabIndex={-1} ref={confirmation}>
        Заявка принята. Мы сообщим вам, когда товар снова появится в наличии.
      </p>
    );
  if (success)
    return <Success waitlist={!preorder} restock={requestedProduct} orderedSlugs={orderedSlugs} />;
  if (preorder && (!cart.ready || !canPreorder))
    return (
      <>
        <Header />
        <main id="main" className="empty-state container">
          <h1 className="sr-only">Форма предзаказа</h1>
          <p role="status">Проверяем корзину…</p>
        </main>
        {footer}
      </>
    );
  const form = (
    <>
        <div className={`form-intro editable-copy${preorder ? " form-intro--preorder" : ""}`}>
          {preorder ? settings.preorderIntro : waitlistIntro}
        </div>
        <form className="request-form" ref={formRef} onSubmit={submit} noValidate aria-busy={pending}>
          <div className="request-fields">
            {!preorder && (
              <WaitlistSelection
                restock={restock}
                initialSize={initialSize}
                errors={errors}
                onChange={() => {
                  setErrors((previous) => ({ ...previous, productSlug: undefined, size: undefined }));
                  setMessage("");
                }}
              />
            )}
            {(preorder ? preorderFields : waitlistFields).map((field) => (
              <Field
                key={field.name}
                field={field}
                errors={errors[field.name]}
              />
            ))}
            <div hidden aria-hidden="true">
              <label htmlFor="website">Сайт</label>
              <input
                id="website"
                name="website"
                autoComplete="off"
                tabIndex={-1}
              />
            </div>
            {message ? (
              <p role="alert" className="form-error">
                {message}
              </p>
            ) : null}
            <div className="form-consent">
              <label>
                <input
                  type="checkbox"
                  name="consent"
                  required
                  aria-invalid={!!errors.consent}
                  aria-describedby={errors.consent ? "consent-error" : undefined}
                />
                <span>
                  Даю{" "}
                  <Link
                    href="/legal/consent"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    согласие на обработку персональных данных
                  </Link>{" "}
                  для рассмотрения заявки и связи по ней.
                </span>
              </label>
              {errors.consent ? (
                <p id="consent-error" className="form-error" role="alert">
                  {errors.consent[0]}
                </p>
              ) : null}
              <p>
                <Link
                  href="/legal/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Политика обработки данных
                </Link>
                .{" "}
                <Link
                  href="/legal/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Условия заказа, доставки и возврата
                </Link>
                .
              </p>
            </div>
          </div>
          <div className="request-action">
            {preorder ? <PreorderSummary items={cart.items} products={products} /> : null}
            <Button type="submit" variant="primary" disabled={pending}>
              {pending ? "Отправка…" : "ОТПРАВИТЬ"}
            </Button>
          </div>
        </form>
    </>
  );
  if (embedded) return form;
  return (
    <>
      <Header />
      <main id="main" className={`form-page form-page--${mode} container`}>
        <h1 className="page-title">
          {preorder ? "ФОРМА ПРЕДЗАКАЗА" : "ЛИСТ ОЖИДАНИЯ"}
        </h1>
        {form}
      </main>
      {footer}
    </>
  );
}
