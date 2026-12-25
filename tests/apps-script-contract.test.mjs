import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { submit } from "../lib/server/submit.ts";
import { sendScriptOrder } from "../lib/server/google-script.ts";
import { CONSENT_VERSION } from "../data/legal.ts";
import { defaultContent } from "../data/content-defaults.ts";

test("Apps Script v9 appends general and size waitlists and keeps the v8 order columns", async (t) => {
  const rows = { Заявки: [], "Лист ожидания": [] };
  const context = {
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: () => "fixture-secret" }),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({
        getSheetByName: (name) =>
          rows[name] ? { appendRow: (row) => rows[name].push(row) } : null,
      }),
    },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (value) => ({ setMimeType: () => value }),
    },
    console: { error: () => {} },
  };
  vm.createContext(context);
  vm.runInContext(
    await readFile(
      new URL("../scripts/google-apps-script.gs", import.meta.url),
      "utf8",
    ),
    context,
  );
  const info = JSON.parse(context.doGet());
  assert.equal(info.supportsWaitlist, true);
  assert.equal(info.supportsWaitlistSizes, true);
  assert.equal(info.version, "northia-waitlist-sizes-v9");
  const previous = [
    process.env.GOOGLE_SCRIPT_URL,
    process.env.GOOGLE_SCRIPT_SECRET,
  ];
  t.after(() => {
    for (const [i, key] of [
      "GOOGLE_SCRIPT_URL",
      "GOOGLE_SCRIPT_SECRET",
    ].entries()) {
      if (previous[i] === undefined) delete process.env[key];
      else process.env[key] = previous[i];
    }
  });
  process.env.GOOGLE_SCRIPT_URL =
    "https://script.google.com/macros/s/fixture/exec";
  process.env.GOOGLE_SCRIPT_SECRET = "fixture-secret";
  t.mock.method(
    globalThis,
    "fetch",
    async (_url, options) =>
      new Response(context.doPost({ postData: { contents: options.body } }), {
        headers: { "Content-Type": "application/json" },
      }),
  );
  const request = new Request("http://localhost/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Тест",
      contact: "@test",
      phone: "+79991234567",
      comment: "=Тестовый комментарий",
      consent: true,
      consentVersion: CONSENT_VERSION,
    }),
  });
  const response = await submit(request, "waitlist", undefined, {
    rateLimit: async () => ({ allowed: true, retryAfter: 0 }),
    readContent: async () => {
      throw new Error("waitlist must not read catalog");
    },
  });
  assert.equal(response.status, 200);
  assert.equal(rows["Лист ожидания"].length, 1);
  assert.deepEqual(Array.from(rows["Лист ожидания"][0]).slice(1), [
    "Тест", "'@test", "'+79991234567", "'=Тестовый комментарий", "Общий лист ожидания", "", "",
  ]);
  const product = {
    ...defaultContent.products[0], sizes: ["S", "M"], soldOutSizes: ["M"],
    name: "=Модель", color: "+Красный",
  };
  const selection = { productSlug: product.slug, size: "M", restock: true };
  const services = {
    rateLimit: async () => ({ allowed: true, retryAfter: 0 }),
    readContent: async () => ({ ...defaultContent, products: [product] }),
  };
  function waitlist(data) {
    const req = new Request("http://localhost/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Тест", contact: "test", comment: "Мой текст", consent: true,
        consentVersion: CONSENT_VERSION, ...data,
      }),
    });
    return submit(req, "waitlist", undefined, services);
  }
  for (const data of [
    { productSlug: product.slug }, { size: "M" }, { ...selection, size: "XL" },
    { ...selection, size: "S" }, { ...selection, productSlug: "missing" },
  ]) {
    assert.equal((await waitlist(data)).status, 400);
  }
  product.hidden = true;
  assert.equal((await waitlist(selection)).status, 400);
  product.hidden = false;
  assert.equal((await waitlist({ ...selection, model: "fake", color: "fake" })).status, 200);
  assert.deepEqual(Array.from(rows["Лист ожидания"][1]).slice(3), [
    "", "Мой текст", "'=Модель", "'+Красный", "M",
  ]);
  assert.equal((await waitlist({ productSlug: product.slug, size: "S" })).status, 200);
  assert.equal(rows["Лист ожидания"][2][7], "S");
  assert.equal(rows["Заявки"].length, 0);
  const orderItems = "=Товар / M / Чёрный / 2 / 4 980 ₽\nХуди / L / Белый / 1 / 1 000 ₽";
  await sendScriptOrder({
    fullName: "Тест", phone: "+79991234567", contact: "@test",
    city: "Тест", pickupAddress: "Тест", comment: "Заявка и согласие",
    orderItems,
  });
  assert.deepEqual(Array.from(rows["Заявки"][0]), [
    "Тест", "'+79991234567", "'@test", "'=Товар / M\nХуди / L", 3, "Тест", "Тест",
    "Заявка и согласие", `'${orderItems}\n\nИтого: 10\u00a0960\u00a0₽`, "Новая",
  ]);
  for (const fields of [
    { contact: "" },
    { model: "Футболка" },
    { color: "Белый", model: "Футболка", size: "invalid" },
  ]) {
    const contents = JSON.stringify({
      secret: "fixture-secret", type: "waitlist", name: "Test", contact: "test", ...fields,
    });
    const invalid = JSON.parse(context.doPost({ postData: { contents } }));
    assert.equal(invalid.error, "Invalid fields");
  }
  assert.equal(rows["Лист ожидания"].length, 3);
});
