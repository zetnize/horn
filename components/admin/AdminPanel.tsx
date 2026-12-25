"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Content, ManagedProduct, Settings } from "@/lib/content-schema";
import {
  DEFAULT_SHIPPING,
  MAX_SHIPPING_TEXT_LENGTH,
  PRODUCT_SIZES,
  PRODUCT_TYPE_LABELS,
  formatPrice,
  formatShipping,
  getSizeGuideImage,
  isSoldOut,
  type Size,
} from "@/data/products";
import { Dialog } from "@/components/Dialog";
import { SuccessCarousel } from "@/components/SuccessCarousel";
import { carouselProducts } from "@/lib/carousel-products";
import {
  catalogRows,
  MAX_CATALOG_DIVIDERS,
  MAX_CATALOG_DIVIDER_TITLE_LENGTH,
  moveCatalogRow,
} from "@/lib/catalog-layout";
import {
  prepareImageUpload,
  uploadedImagePath,
} from "@/lib/admin-upload";

const sizeStates = {
  available: "В наличии",
  soldOut: "Нет в наличии",
  hidden: "Скрыт",
} as const;

const settingsFields: [Exclude<keyof Settings, "successCarousel" | "catalogDividers">, string, boolean?][] = [
  ["heroCaption", "Подпись главного изображения"],
  ["heroAlt", "Описание главного изображения (alt)"],
  ["brandCopy", "Текст о бренде", true],
  ["catalogTitle", "Заголовок каталога"],
  ["dropCaption", "Подпись новой коллекции"],
  ["dropAlt", "Описание изображения коллекции (alt)"],
  ["dropCopy", "Текст новой коллекции", true],
  ["waitlistButtonText", "Текст кнопки листа ожидания на главной"],
  ["preorderIntro", "Текст перед формой предзаказа", true],
  ["waitlistIntro", "Текст листа ожидания", true],
  ["telegram", "Ссылка на Telegram (https://)"],
  ["channel", "Ссылка на Telegram-канал (https://)"],
  ["legalName", "Юридическое имя в подвале"],
];
function TextField({
  label,
  value,
  onChange,
  multiline = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  disabled?: boolean;
}) {
  return (
    <label>
      {label}
      {multiline ? (
        <textarea
          rows={6}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}
function Upload({
  label,
  value,
  onChange,
  onBusy,
  onClear,
}: {
  label: string;
  value: string;
  onChange: (path: string) => void;
  onBusy: (busy: boolean) => void;
  onClear?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="admin-upload">
      {value && (
        <Image src={value} alt={label} width={160} height={160} sizes="160px" />
      )}
      <label>
        {label}
        <input
          type="file"
          accept="image/png,image/jpeg,.png,.jpg,.jpeg"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            onBusy(true);
            setError("");
            try {
              const image = await prepareImageUpload(file);
              const response = await fetch("/api/admin/upload", {
                method: "POST",
                headers: { "Content-Type": image.type },
                body: image,
              });
              onChange(await uploadedImagePath(response));
            } catch (err) {
              setError(err instanceof Error ? err.message : "Ошибка загрузки");
            } finally {
              setBusy(false);
              onBusy(false);
            }
          }}
        />
      </label>
      {onClear && value && (
        <button type="button" onClick={onClear}>Использовать мобильное фото</button>
      )}
      <p className="admin-hint">
        PNG до 4 МБ, JPG до 10 МБ. JPG больше 4 МБ сжимается перед отправкой.
      </p>
      {busy && <p role="status">Загрузка…</p>}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </div>
  );
}
function SuccessCarouselEditor({ value, products, onChange, onBusy }: {
  value: Settings["successCarousel"];
  products: ManagedProduct[];
  onChange: (value: Settings["successCarousel"]) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [preview, setPreview] = useState(false);
  function update(index: number, patch: Partial<Settings["successCarousel"]["slides"][number]>) {
    onChange({ ...value, slides: value.slides.map((slide, i) => i === index ? { ...slide, ...patch } : slide) });
  }
  function move(index: number, direction: number) {
    const slides = [...value.slides];
    const target = index + direction;
    [slides[index], slides[target]] = [slides[target], slides[index]];
    onChange({ ...value, slides });
  }
  return (
    <section className="admin-carousel-editor" aria-labelledby="admin-carousel-title">
      <h2 id="admin-carousel-title">Карусель после заказа</h2>
      <p className="admin-hint">Показывается под ссылкой «Вернуться на главную» после успешного предзаказа. До 10 слайдов. Изменения появятся на сайте после сохранения.</p>
      <label className="admin-carousel-toggle">
        <input type="checkbox" checked={value.enabled} onChange={(event) => onChange({ ...value, enabled: event.target.checked })} />
        Показывать карусель
      </label>
      <label className="admin-carousel-toggle">
        <input type="checkbox" checked={value.useCatalog} onChange={(event) => onChange({ ...value, useCatalog: event.target.checked })} />
        Показывать другие товары каталога
      </label>
      {value.useCatalog && <p className="admin-hint">Фото, названия и ссылки берутся из раздела «Товары». Заказанные модели и скрытые товары исключаются автоматически. Порядок — как в каталоге, до 10 товаров. В предпросмотре показан каталог без исключений.</p>}
      {!value.useCatalog && value.slides.map((slide, index) => (
        <fieldset className="admin-carousel-slide" key={index}>
          <legend>Слайд {index + 1}</legend>
          <Upload label={`Фото слайда ${index + 1}`} value={slide.image} onChange={(image) => update(index, { image })} onBusy={onBusy} />
          <TextField label="Описание фото (alt)" value={slide.alt} onChange={(alt) => update(index, { alt })} />
          <TextField label="Заголовок (необязательно)" value={slide.title} onChange={(title) => update(index, { title })} />
          <TextField label="Текст кнопки (необязательно)" value={slide.buttonText} onChange={(buttonText) => update(index, { buttonText })} />
          <TextField label="Адрес кнопки (/product/… или https://…)" value={slide.href} onChange={(href) => update(index, { href })} />
          <p className="admin-hint">Кнопка видна, если заполнены текст и адрес.</p>
          <div className="admin-carousel-actions">
            <button type="button" disabled={index === 0} aria-label={`Поднять слайд ${index + 1}`} onClick={() => move(index, -1)}>Выше</button>
            <button type="button" disabled={index === value.slides.length - 1} aria-label={`Опустить слайд ${index + 1}`} onClick={() => move(index, 1)}>Ниже</button>
            <button type="button" aria-label={`Удалить слайд ${index + 1}`} onClick={() => onChange({ ...value, slides: value.slides.filter((_, i) => i !== index) })}>Удалить</button>
          </div>
        </fieldset>
      ))}
      {!value.useCatalog && <button type="button" disabled={value.slides.length >= 10} onClick={() => onChange({ ...value, slides: [...value.slides, {
        image: "/assets/product-placeholder.svg", alt: "Изображение слайда ожидается", title: "", buttonText: "", href: "",
      }] })}>Добавить слайд</button>}
      <button type="button" aria-expanded={preview} onClick={() => setPreview(!preview)}>{preview ? "Скрыть превью" : "Предпросмотр карусели"}</button>
      {preview && (value.enabled && carouselProducts(value, products, []).slides.length ? <SuccessCarousel config={carouselProducts(value, products, [])} /> : <p role="status">Карусель выключена или список слайдов пуст.</p>)}
    </section>
  );
}
export function AdminPanel({ initial }: { initial: Content }) {
  const [data, setData] = useState(initial);
  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<"products" | "content">("products");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const productList = useRef<HTMLOListElement>(null);
  const [savedSlugs, setSavedSlugs] = useState(
    () => new Set(initial.products.map((p) => p.slug)),
  );
  const router = useRouter();
  useEffect(() => {
    if (selected !== null && tab === "products") {
      const editor = document.getElementById("admin-product-editor");
      editor?.scrollIntoView({ block: "start" });
      editor?.focus({ preventScroll: true });
    }
  }, [selected, tab]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const onBusy = (value: boolean) => setUploads((n) => n + (value ? 1 : -1));
  function change(fn: (current: Content) => Content) {
    setData(fn);
    setDirty(true);
    setMessage("");
  }
  function setting<K extends keyof Settings>(key: K, value: Settings[K]) {
    change((d) => ({ ...d, settings: { ...d.settings, [key]: value } }));
  }
  function product(patch: Partial<ManagedProduct>) {
    change((d) => ({
      ...d,
      products: d.products.map((p, i) =>
        i === selected ? { ...p, ...patch } : p,
      ),
    }));
  }
  const current = selected === null ? null : data.products[selected];
  const rows = catalogRows(data);

  function setSizeState(size: Size, state: keyof typeof sizeStates) {
    if (!current) return;
    product({
      sizes: PRODUCT_SIZES.filter((s) => s === size ? state !== "hidden" : current.sizes.includes(s)),
      soldOutSizes: PRODUCT_SIZES.filter((s) =>
        s === size ? state === "soldOut" : current.soldOutSizes?.includes(s),
      ),
    });
  }

  function addDivider() {
    const id = crypto.randomUUID();
    const position = selected === null ? Math.max(0, data.products.length - 1) : selected + 1;
    setting("catalogDividers", [
      ...data.settings.catalogDividers,
      { id, title: "Коллекция", position },
    ]);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }
  async function save() {
    setBusy(true);
    setMessage("");
    setFailure(false);
    try {
      const response = await fetch("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      setData(result);
      setDirty(false);
      setSavedSlugs(
        new Set(result.products.map((p: ManagedProduct) => p.slug)),
      );
      setMessage("Изменения сохранены. Сайт обновлён.");
      router.refresh();
    } catch (error) {
      setFailure(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Ошибка соединения. Изменения не сохранены.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-top">
        <Link href="/" target="_blank">
          Открыть сайт ↗
        </Link>
        <button
          type="button"
          disabled={busy || uploads > 0}
          onClick={async () => {
            if (dirty && !window.confirm("Выйти без сохранения изменений?"))
              return;
            try {
              const response = await fetch("/api/admin/session", {
                method: "DELETE",
              });
              if (!response.ok) throw new Error();
              router.refresh();
            } catch {
              setFailure(true);
              setMessage("Не удалось выйти. Повторите попытку.");
            }
          }}
        >
          Выйти
        </button>
      </div>
      <nav className="admin-tabs" aria-label="Разделы управления">
        <button
          aria-pressed={tab === "products"}
          onClick={() => setTab("products")}
        >
          Товары ({data.products.length})
        </button>
        <button
          aria-pressed={tab === "content"}
          onClick={() => setTab("content")}
        >
          Контент сайта
        </button>
      </nav>
      <fieldset disabled={busy || uploads > 0} className="admin-fields">
        {tab === "content" ? (
          <section>
            <h2>Содержимое сайта</h2>
            <Upload
              label="Главное изображение для телефона и планшета"
              value={data.settings.heroImage}
              onChange={(p) => setting("heroImage", p)}
              onBusy={onBusy}
            />
            <Upload
              label="Главное изображение для компьютера"
              value={data.settings.heroDesktopImage}
              onChange={(p) => setting("heroDesktopImage", p)}
              onClear={() => setting("heroDesktopImage", "")}
              onBusy={onBusy}
            />
            <Upload
              label="Изображение новой коллекции для телефона и планшета"
              value={data.settings.dropImage}
              onChange={(p) => setting("dropImage", p)}
              onBusy={onBusy}
            />
            <Upload
              label="Изображение новой коллекции для компьютера"
              value={data.settings.dropDesktopImage}
              onChange={(p) => setting("dropDesktopImage", p)}
              onClear={() => setting("dropDesktopImage", "")}
              onBusy={onBusy}
            />
            <p className="admin-hint">Фото для компьютера показывается от 1024 px. Если поле пустое, используется мобильное фото.</p>
            {settingsFields.map(([key, label, multiline]) => (
              <TextField
                key={key}
                label={label}
                value={data.settings[key]}
                multiline={multiline}
                onChange={(v) => setting(key, v)}
              />
            ))}
            <SuccessCarouselEditor
              value={data.settings.successCarousel}
              products={data.products}
              onChange={(value) => setting("successCarousel", value)}
              onBusy={onBusy}
            />
          </section>
        ) : (
          <section>
            <h2>Каталог</h2>
            <div className="admin-catalog-add">
              <button
                className="button"
                onClick={() => {
                  const newProduct: ManagedProduct = {
                    slug: `product-${Date.now()}`,
                    name: "Новый товар",
                    price: 4980,
                    sizes: ["S", "M"],
                    color: "молочный",
                    shipping: DEFAULT_SHIPPING,
                    type: "tee",
                    images: ["/assets/product-placeholder.svg"],
                    description: "Добавьте описание товара.",
                    delivery: "Добавьте условия доставки.",
                    care: "Добавьте состав и рекомендации по уходу.",
                    hidden: true,
                  };
                  setSelected(data.products.length);
                  change((d) => ({
                    ...d,
                    products: [...d.products, newProduct],
                  }));
                }}
              >
                + Добавить товар
              </button>
              <button
                type="button"
                className="button"
                onClick={addDivider}
                disabled={data.settings.catalogDividers.length >= MAX_CATALOG_DIVIDERS}
              >
                + Добавить разделитель
              </button>
            </div>
            {data.settings.catalogDividers.length > 0 && (
              <p className="admin-hint">
                Стрелки меняют порядок товаров и разделителей. Заголовок виден на сайте, если в его разделе есть видимые товары.
              </p>
            )}
            <ol
              className="admin-products"
              ref={productList}
              tabIndex={-1}
              aria-label="Порядок каталога"
            >
              {rows.map((row, index) => {
                const title = row.kind === "product"
                  ? row.product.name
                  : `разделитель «${row.divider.title}»`;
                const key = row.kind === "product" ? `product-${row.productIndex}` : row.divider.id;

                return (
                  <li key={key}>
                    {row.kind === "product" ? (
                      <button
                        className="admin-product-select"
                        aria-pressed={selected === row.productIndex}
                        onClick={() => setSelected(row.productIndex)}
                      >
                        {row.product.name}
                        <small>
                          {formatPrice(row.product.price)} · {row.product.hidden ? "Скрыт" : "На сайте"}
                          {isSoldOut(row.product) && " · Нет в наличии"}
                        </small>
                      </button>
                    ) : (
                      <label className="admin-divider-label">
                        Текст разделителя
                        <input
                          id={row.divider.id}
                          value={row.divider.title}
                          maxLength={MAX_CATALOG_DIVIDER_TITLE_LENGTH}
                          required
                          onChange={(event) => {
                            const title = event.target.value;
                            change((current) => ({
                              ...current,
                              settings: {
                                ...current.settings,
                                catalogDividers: current.settings.catalogDividers.map((divider) =>
                                  divider.id === row.divider.id ? { ...divider, title } : divider,
                                ),
                              },
                            }));
                          }}
                        />
                      </label>
                    )}
                    <div className="admin-order">
                      {[-1, 1].map((direction) => (
                        <button
                          key={direction}
                          type="button"
                          aria-label={`${direction < 0 ? "Поднять" : "Опустить"} ${title}`}
                          disabled={index + direction < 0 || index + direction >= rows.length}
                          onClick={(event) => {
                            change((content) => moveCatalogRow(content, index, direction));
                            if (row.kind === "product") {
                              setSelected(null);
                            } else {
                              const button = event.currentTarget;
                              requestAnimationFrame(() => {
                                if (button.disabled) document.getElementById(row.divider.id)?.focus();
                                else button.focus();
                              });
                            }
                          }}
                        >
                          {direction < 0 ? "↑" : "↓"}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="admin-product-delete"
                        aria-label={row.kind === "product"
                          ? `Удалить ${title}, ${row.product.color}, ${row.product.slug}`
                          : `Удалить ${title}`}
                        onClick={() => {
                          if (row.kind === "product") {
                            setDeleting(row.productIndex);
                          } else {
                            setting("catalogDividers", data.settings.catalogDividers.filter(
                              (divider) => divider.id !== row.divider.id,
                            ));
                            productList.current?.focus();
                          }
                        }}
                      >
                        Удалить
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
            {current && (
              <div
                className="admin-editor"
                id="admin-product-editor"
                tabIndex={-1}
              >
                <h2>Редактор товара</h2>
                <TextField
                  label="Название"
                  value={current.name}
                  onChange={(name) => product({ name })}
                />
                <TextField
                  label="Адрес товара (латиница и дефисы)"
                  value={current.slug}
                  disabled={savedSlugs.has(current.slug)}
                  onChange={(slug) => product({ slug })}
                />
                <p className="admin-hint">
                  После сохранения адрес закрепляется, чтобы ссылки и корзины
                  продолжали работать.
                </p>
                <label>
                  Цена, ₽
                  <input
                    type="number"
                    min={1}
                    max={10000000}
                    step={1}
                    value={current.price}
                    onChange={(e) => product({ price: Number(e.target.value) })}
                  />
                </label>
                <TextField
                  label="Цвет"
                  value={current.color}
                  onChange={(color) => product({ color })}
                />
                <label>
                  Текст о сроке отправки
                  <input
                    value={formatShipping(current)}
                    onChange={(e) => product({ shippingText: e.target.value })}
                    maxLength={MAX_SHIPPING_TEXT_LENGTH}
                    required
                    aria-describedby="admin-shipping-hint"
                  />
                  <span id="admin-shipping-hint" className="admin-hint">
                    Вся строка целиком. Например, «Отправим в течение 5 дней».
                  </span>
                </label>
                <label>
                  Тип товара
                  <select
                    value={current.type}
                    onChange={(e) =>
                      product({
                        type: e.target.value as ManagedProduct["type"],
                      })
                    }
                  >
                    {Object.entries(PRODUCT_TYPE_LABELS).map(([type, label]) => (
                      <option key={type} value={type}>{label}</option>
                    ))}
                  </select>
                </label>
                <fieldset>
                  <legend>Наличие по размерам</legend>
                  <label className="admin-check">
                    <input
                      type="checkbox"
                      checked={current.soldOut ?? false}
                      onChange={(e) => product({ soldOut: e.target.checked })}
                    />
                    Нет в наличии для всей модели
                  </label>
                  {current.soldOut && (
                    <p className="admin-hint">Все видимые размеры временно недоступны. После снятия галочки применятся настройки ниже.</p>
                  )}
                  <table className="admin-sizes">
                    <thead>
                      <tr>
                        <th scope="col">Размер</th>
                        {Object.values(sizeStates).map((label) => <th key={label} scope="col">{label}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {PRODUCT_SIZES.map((size) => {
                        const selectedState = !current.sizes.includes(size) ? "hidden"
                          : current.soldOutSizes?.includes(size) ? "soldOut" : "available";
                        return (
                          <tr key={size}>
                            <th scope="row">{size}</th>
                            {(Object.keys(sizeStates) as (keyof typeof sizeStates)[]).map((state) => (
                              <td key={state}>
                                <label>
                                  <input
                                    type="radio"
                                    name={`stock-${size}`}
                                    value={state}
                                    aria-label={`${size} — ${sizeStates[state]}`}
                                    checked={selectedState === state}
                                    onChange={() => setSizeState(size, state)}
                                  />
                                </label>
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {!current.sizes.length && <p role="alert">Оставьте хотя бы один видимый размер.</p>}
                </fieldset>
                <h3>Размерная сетка</h3>
                <p className="admin-hint">
                  Загрузите таблицу для этого товара. Она откроется по ссылке
                  «Размерная сетка» на странице товара после сохранения.
                </p>
                <Upload
                  key={selected}
                  label="Загрузить размерную сетку"
                  value={getSizeGuideImage(current) ?? ""}
                  onChange={(sizeGuideImage) => product({ sizeGuideImage })}
                  onBusy={onBusy}
                />
                {current.sizeGuideImage && (
                  <button
                    type="button"
                    onClick={() => product({ sizeGuideImage: undefined })}
                  >
                    Удалить загруженную сетку
                  </button>
                )}
                <label className="admin-check">
                  <input
                    type="checkbox"
                    checked={!current.hidden}
                    onChange={(e) => product({ hidden: !e.target.checked })}
                  />
                  Показывать на сайте
                </label>
                <TextField
                  label="Описание"
                  multiline
                  value={current.description}
                  onChange={(description) => product({ description })}
                />
                <TextField
                  label="Доставка"
                  multiline
                  value={current.delivery}
                  onChange={(delivery) => product({ delivery })}
                />
                <TextField
                  label="Состав и уход"
                  multiline
                  value={current.care}
                  onChange={(care) => product({ care })}
                />
                <h3>Фотографии</h3>
                <p className="admin-hint">
                  Первая фотография — обложка. JPEG, PNG, WebP, до 8 МБ.
                </p>
                {current.images.map((src, i) => (
                  <div key={`${selected}-${i}`} className="admin-photo">
                    <Upload
                      label={`Фотография ${i + 1}`}
                      value={src}
                      onBusy={onBusy}
                      onChange={(p) =>
                        product({
                          images: current.images.map((old, j) =>
                            j === i ? p : old,
                          ),
                        })
                      }
                    />
                    <div className="admin-order">
                      <button
                        disabled={i === 0}
                        onClick={() => {
                          const images = [...current.images];
                          [images[i - 1], images[i]] = [
                            images[i],
                            images[i - 1],
                          ];
                          product({ images });
                        }}
                      >
                        Раньше
                      </button>
                      <button
                        disabled={current.images.length === 1}
                        onClick={() =>
                          product({
                            images: current.images.filter((_, j) => j !== i),
                          })
                        }
                      >
                        Убрать из товара
                      </button>
                    </div>
                  </div>
                ))}
                {current.images.length < 12 && (
                  <Upload
                    label="Добавить фотографию"
                    value=""
                    onBusy={onBusy}
                    onChange={(p) =>
                      product({ images: [...current.images, p] })
                    }
                  />
                )}
              </div>
            )}
          </section>
        )}
      </fieldset>
      <div className="admin-save">
        <p>
          {dirty ? "Есть несохранённые изменения" : "Все изменения сохранены"}
        </p>
        <button
          className="button"
          disabled={!dirty || busy || uploads > 0}
          onClick={save}
        >
          {busy ? "Сохранение…" : "Сохранить изменения"}
        </button>
        {message && (
          <p
            role={failure ? "alert" : "status"}
            className={failure ? "form-error" : ""}
          >
            {message}
          </p>
        )}
      </div>
      {deleting !== null && data.products[deleting] && (
        <Dialog
          labelId="admin-delete-title"
          onDismiss={() => setDeleting(null)}
          className="admin-delete-dialog"
        >
          <h2 id="admin-delete-title">Удалить товар?</h2>
          <p className="admin-delete-name">{data.products[deleting].name}</p>
          <p className="admin-hint">
            {data.products[deleting].color} · {data.products[deleting].slug}
          </p>
          <p>
            Товар будет удалён из каталога после нажатия «Сохранить изменения».
            Фотографии и ранее оформленные заказы сохранятся.
          </p>
          <div className="admin-delete-actions">
            <button type="button" onClick={() => setDeleting(null)}>
              Отмена
            </button>
            <button
              type="button"
              className="admin-delete-confirm"
              onClick={() => {
                change((d) => ({
                  ...d,
                  products: d.products.filter((_, index) => index !== deleting),
                  settings: {
                    ...d.settings,
                    catalogDividers: d.settings.catalogDividers.map((divider) =>
                      divider.position > deleting ? { ...divider, position: divider.position - 1 } : divider,
                    ),
                  },
                }));
                setSelected((index) =>
                  index === null || index === deleting
                    ? null
                    : index > deleting
                      ? index - 1
                      : index,
                );
                setDeleting(null);
                setFailure(false);
                setMessage(
                  "Товар убран из списка. Сохраните изменения, чтобы обновить сайт.",
                );
                requestAnimationFrame(() =>
                  productList.current?.focus({ preventScroll: true }),
                );
              }}
            >
              Удалить товар
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
