const SCRIPT_VERSION = "northia-waitlist-sizes-v9";
const ORDER_SHEET_NAME = "Заявки";
const WAITLIST_SHEET_NAME = "Лист ожидания";

function doGet() {
  return json({ success: true, supportsWaitlist: true, supportsWaitlistSizes: true });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return json({ success: false, error: "Invalid fields" });
    }

    const data = JSON.parse(e.postData.contents);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return json({ success: false, error: "Invalid fields" });
    }

    const secret = PropertiesService.getScriptProperties().getProperty("FORM_SECRET");
    if (!secret || data.secret !== secret) {
      return json({ success: false, error: "Unauthorized" });
    }

    const type = data.type === undefined ? "preorder" : text(data.type);
    if (type !== "preorder" && type !== "waitlist") {
      return json({ success: false, error: "Invalid fields" });
    }

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    if (!spreadsheet) return json({ success: false, error: "Sheet not found" });

    if (type === "waitlist") {
      const name = text(data.name ?? data.fullName);
      const contact = text(data.contact);
      const phone = text(data.phone);
      const comment = text(data.comment);
      const consentVersion = text(data.consentVersion);
      const model = text(data.model);
      const color = text(data.color);
      const size = text(data.size);
      const hasSelection = Boolean(model || color || size);
      const phoneDigits = phone.replace(/\D/g, "");

      if (
        !name ||
        !contact ||
        name.length > 150 ||
        contact.length > 150 ||
        consentVersion.length > 100 ||
        model.length > 200 ||
        color.length > 100 ||
        (hasSelection && (!model || !color || !["XS", "S", "M", "L", "XL", "XXL"].includes(size))) ||
        comment.length > 2000 ||
        phone.length > 40 ||
        (phone && (!/^[+\d\s()-]+$/.test(phone) || phoneDigits.length < 7 || phoneDigits.length > 15))
      ) {
        return json({ success: false, error: "Invalid fields" });
      }

      const sheet = spreadsheet.getSheetByName(WAITLIST_SHEET_NAME);
      if (!sheet) return json({ success: false, error: "Sheet not found" });

      sheet.appendRow([
        new Date(),
        safe(name),
        safe(contact),
        phone ? "'" + phone : "",
        safe(comment),
        hasSelection ? safe(model) : "Общий лист ожидания",
        safe(color),
        safe(size),
      ]);

      return json({ success: true, message: "Waitlist application saved" });
    }

    const fullName = text(data.fullName);
    const phone = text(data.phone);
    const contact = text(data.contact);
    const city = text(data.city);
    const pickupAddress = text(data.pickupAddress);
    const orderItems = text(data.orderItems);
    const comment = text(data.comment);

    if (
      !fullName ||
      !phone ||
      !city ||
      !pickupAddress ||
      !orderItems ||
      fullName.length > 150 ||
      phone.length > 40 ||
      contact.length > 150 ||
      city.length > 100 ||
      pickupAddress.length > 300 ||
      comment.length > 2000 ||
      orderItems.length > 2000
    ) {
      return json({ success: false, error: "Invalid fields" });
    }

    const summary = summarizeOrderItems(orderItems);
    if (!summary) return json({ success: false, error: "Invalid fields" });

    const sheet = spreadsheet.getSheetByName(ORDER_SHEET_NAME);
    if (!sheet) return json({ success: false, error: "Sheet not found" });

    sheet.appendRow([
      safe(fullName),
      "'" + phone,
      safe(contact),
      safe(summary.models),
      summary.quantity,
      safe(city),
      safe(pickupAddress),
      safe(customerComment(comment)),
      safe(orderItems + "\n\nИтого: " + summary.totalLabel),
      "Новая",
    ]);

    return json({ success: true, message: "Application saved" });
  } catch (_) {
    console.error("NORTHIA: request processing failed");
    return json({ success: false, error: "Server error" });
  }
}

function customerComment(comment) {
  // The site appends its order ID, consent and summary after the buyer's text.
  const envelope = /^(?:([\s\S]*)\r?\n\r?\n)?Заявка: [0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\r?\n\r?\nСогласие: [^\r\n]+; форма: preorder\r?\n\r?\nСостав заказа \([^\r\n]+\):\r?\n[\s\S]*$/i;
  const match = comment.match(envelope);
  return match ? text(match[1]) : comment;
}

function summarizeOrderItems(orderItems) {
  const models = [];
  let quantity = 0;
  let total = 0;

  for (const line of orderItems.split(/\r?\n/)) {
    if (!line.trim()) continue;

    // Site format: name / size / color / quantity / unit price.
    const parts = line.split(" / ");
    if (parts.length < 5) return null;

    const price = text(parts.pop()).match(/^(\d+(?:[ \u00a0\u202f]\d{3})*)\s*(?:₽|р\.?)$/iu);
    const itemQuantity = Number(parts.pop());
    const color = text(parts.pop());
    const size = text(parts.pop());
    const name = text(parts.join(" / "));
    const unitPrice = price ? Number(price[1].replace(/\s/g, "")) : NaN;

    if (!name || !size || !color || !Number.isSafeInteger(itemQuantity) || itemQuantity < 1 ||
        !Number.isSafeInteger(unitPrice) || unitPrice < 1) {
      return null;
    }

    models.push(name + " / " + size);
    quantity += itemQuantity;
    total += unitPrice * itemQuantity;
    if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(total)) return null;
  }

  if (!models.length) return null;

  const totalLabel = String(total).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + "\u00a0₽";
  return {
    models: models.join("\n"),
    quantity,
    totalLabel,
  };
}

function text(value) {
  return String(value ?? "").trim();
}

function safe(value) {
  return /^\s*[=+@-]/.test(value) ? "'" + value : value;
}

function json(data) {
  return ContentService
    .createTextOutput(JSON.stringify(Object.assign({}, data, { version: SCRIPT_VERSION })))
    .setMimeType(ContentService.MimeType.JSON);
}
