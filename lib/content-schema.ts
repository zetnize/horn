import { z } from "zod";
import { MAX_CATALOG_DIVIDERS, MAX_CATALOG_DIVIDER_TITLE_LENGTH } from "@/lib/catalog-layout";
import {
  MAX_SHIPPING_TEXT_LENGTH,
  PRODUCT_SIZES,
  PRODUCT_TYPE_LABELS,
} from "@/data/products";
const text = z.string().trim().min(1).max(10000);
export const imagePath = z
  .string()
  .regex(
    /^\/(?:assets\/[a-zA-Z0-9_-]+\.svg|media\/[a-f0-9-]+\.(?:jpg|png|webp))$/,
  );
const link = z.union([
  z.literal(""),
  z.string().url().startsWith("https://").max(500),
]);
export const productSchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(100),
  name: text.max(200),
  price: z.number().int().min(1).max(10000000),
  sizes: z
    .array(z.enum(PRODUCT_SIZES))
    .min(1, "Оставьте хотя бы один видимый размер")
    .max(PRODUCT_SIZES.length)
    .refine((v) => new Set(v).size === v.length),
  color: text.max(100),
  shipping: text.max(200),
  shippingText: text.max(MAX_SHIPPING_TEXT_LENGTH).optional(),
  type: z.enum(
    Object.keys(PRODUCT_TYPE_LABELS) as (keyof typeof PRODUCT_TYPE_LABELS)[],
  ),
  images: z.array(imagePath).min(1).max(12),
  sizeGuideImage: imagePath.optional(),
  description: text,
  delivery: text,
  care: text,
  hidden: z.boolean(),
  soldOut: z.boolean().optional(),
  soldOutSizes: z.array(z.enum(PRODUCT_SIZES)).max(PRODUCT_SIZES.length).optional(),
}).refine(({ sizes, soldOutSizes = [] }) =>
  new Set(soldOutSizes).size === soldOutSizes.length &&
  soldOutSizes.every((size) => sizes.includes(size)), {
  path: ["soldOutSizes"],
  message: "Отсутствующие размеры должны быть видимыми и не повторяться",
});
export const carouselSlideSchema = z.object({
  image: imagePath,
  alt: text.max(300),
  title: z.string().trim().max(150),
  buttonText: z.string().trim().max(60),
  href: z.union([
    link,
    z.string().regex(/^\/(?!\/)[a-zA-Z0-9/_#?=&%\-]*$/).max(500),
  ]),
});
export const defaultSuccessCarousel = {
  enabled: true,
  useCatalog: true,
  slides: [1, 2, 3].map((number) => ({
    image: "/assets/product-placeholder.svg",
    alt: `Изображение слайда ${number} ожидается`,
    title: "",
    buttonText: "",
    href: "",
  })),
};
export const defaultWaitlistButtonText = "лист ожидания";
export const settingsSchema = z.object({
  heroImage: imagePath,
  heroDesktopImage: imagePath.or(z.literal("")).default(""),
  heroAlt: text.max(300),
  heroCaption: text.max(200),
  brandCopy: text,
  catalogTitle: text.max(200),
  catalogDividers: z.array(z.object({
    id: z.uuid(),
    title: text.max(MAX_CATALOG_DIVIDER_TITLE_LENGTH),
    position: z.number().int().min(0).max(300),
  }))
    .max(MAX_CATALOG_DIVIDERS)
    .refine((dividers) => new Set(dividers.map(({ id }) => id)).size === dividers.length, "Разделители должны быть уникальны")
    .default([]),
  dropImage: imagePath,
  dropDesktopImage: imagePath.or(z.literal("")).default(""),
  dropAlt: text.max(300),
  dropCaption: text.max(200),
  dropCopy: text,
  waitlistButtonText: text.max(60).default(defaultWaitlistButtonText),
  preorderIntro: text,
  waitlistIntro: text,
  telegram: link,
  channel: link,
  legalName: text.max(300),
  successCarousel: z
    .object({
      enabled: z.boolean(),
      useCatalog: z.boolean().default(true),
      slides: z.array(carouselSlideSchema).max(10),
    })
    .default(defaultSuccessCarousel),
});
export const contentSchema = z.object({
  revision: z.number().int().nonnegative(),
  products: z
    .array(productSchema)
    .max(300)
    .refine(
      (v) => new Set(v.map((p) => p.slug)).size === v.length,
      "Адреса товаров должны быть уникальны",
    ),
  settings: settingsSchema,
});
export type Content = z.infer<typeof contentSchema>;
export type ManagedProduct = z.infer<typeof productSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type CarouselSlide = z.infer<typeof carouselSlideSchema>;
