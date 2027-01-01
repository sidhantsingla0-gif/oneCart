const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_X = 45;
const RIGHT_X = PAGE_WIDTH - MARGIN_X;

const sanitizePdfText = (value) => {
  return String(value ?? "")
    .replace(/₹/g, "Rs. ")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
};

const formatCurrency = (amount, currencySymbol = "Rs. ") => {
  const prefix = currencySymbol === "₹" ? "Rs. " : sanitizePdfText(currencySymbol);
  const num = Number(amount || 0);
  return `${prefix}${num.toFixed(2)}`;
};

const wrapLine = (text, maxChars) => {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    if (current.length + 1 + words[i].length <= maxChars) {
      current += ` ${words[i]}`;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
};

/**
 * Build a standards-compliant PDF 1.4 invoice buffer for an order.
 */
export function buildInvoicePdfBytes(order, currency = "₹") {
  const pages = [];
  let ops = [];
  let y = PAGE_HEIGHT;

  const drawText = (x, posY, text, { font = "F1", size = 10, color = "0.12 0.16 0.23" } = {}) => {
    ops.push(`${color} rg`);
    ops.push(`BT /${font} ${size} Tf 1 0 0 1 ${x} ${posY} Tm (${sanitizePdfText(text)}) Tj ET`);
  };

  const drawRightText = (rightX, posY, text, { font = "F1", size = 10, color = "0.12 0.16 0.23" } = {}) => {
    // Approximate Helvetica average char width (~0.52 * size) for clean right-alignment
    const safe = String(text ?? "").replace(/₹/g, "Rs. ");
    const approxWidth = safe.length * size * 0.51;
    drawText(Math.max(MARGIN_X, rightX - approxWidth), posY, safe, { font, size, color });
  };

  const drawLine = (x1, y1, x2, y2, color = "0.85 0.88 0.91", width = 0.75) => {
    ops.push(`${color} RG ${width} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  const drawRect = (x, posY, w, h, color) => {
    ops.push(`${color} rg ${x} ${posY} ${w} ${h} re f`);
  };

  const pushPage = () => {
    pages.push(ops.join("\n"));
    ops = [];
  };

  const drawTableHeader = (topY) => {
    drawRect(MARGIN_X, topY - 22, RIGHT_X - MARGIN_X, 22, "0.93 0.95 0.97");
    drawText(MARGIN_X + 8, topY - 15, "#", { font: "F2", size: 9 });
    drawText(MARGIN_X + 30, topY - 15, "ITEM DESCRIPTION", { font: "F2", size: 9 });
    drawText(340, topY - 15, "SIZE", { font: "F2", size: 9 });
    drawText(395, topY - 15, "QTY", { font: "F2", size: 9 });
    drawText(445, topY - 15, "PRICE", { font: "F2", size: 9 });
    drawText(508, topY - 15, "TOTAL", { font: "F2", size: 9 });
    return topY - 30;
  };

  // --- PAGE 1 HEADER BANNER ---
  drawRect(0, PAGE_HEIGHT - 96, PAGE_WIDTH, 96, "0.06 0.09 0.16");
  drawText(MARGIN_X, PAGE_HEIGHT - 44, "oneCart", { font: "F2", size: 22, color: "1 1 1" });
  drawText(MARGIN_X, PAGE_HEIGHT - 64, "ORDER INVOICE & RECEIPT", {
    font: "F1",
    size: 10,
    color: "0.40 0.85 0.95",
  });

  const orderShortId = String(order?._id || "00000000").slice(-8).toUpperCase();
  const orderDate = order?.date ? new Date(order.date).toDateString() : new Date().toDateString();

  drawRightText(RIGHT_X, PAGE_HEIGHT - 40, `Invoice #INV-${orderShortId}`, {
    font: "F2",
    size: 12,
    color: "1 1 1",
  });
  drawRightText(RIGHT_X, PAGE_HEIGHT - 58, `Date: ${orderDate}`, {
    font: "F1",
    size: 9,
    color: "0.80 0.85 0.90",
  });
  drawRightText(RIGHT_X, PAGE_HEIGHT - 74, `Status: ${order?.status || "Order Placed"}`, {
    font: "F2",
    size: 9,
    color: "0.40 0.85 0.95",
  });

  // --- BILLING & PAYMENT METADATA ---
  y = PAGE_HEIGHT - 124;
  const addr = order?.address || {};
  const fullName = `${addr.firstName || ""} ${addr.lastName || ""}`.trim() || "Customer";

  drawText(MARGIN_X, y, "BILLED & SHIPPED TO", { font: "F2", size: 9, color: "0.42 0.45 0.50" });
  drawText(340, y, "PAYMENT & ORDER DETAILS", { font: "F2", size: 9, color: "0.42 0.45 0.50" });

  y -= 16;
  drawText(MARGIN_X, y, fullName, { font: "F2", size: 11 });
  drawText(340, y, `Order ID: ${String(order?._id || "-")}`, { font: "F1", size: 9 });

  y -= 14;
  const streetLines = wrapLine(addr.street || "-", 40);
  drawText(MARGIN_X, y, streetLines[0], { font: "F1", size: 9.5 });
  drawText(340, y, `Method: ${order?.paymentMethod || "COD"}`, { font: "F1", size: 9.5 });

  y -= 14;
  const cityLine = `${addr.city || ""}, ${addr.state || ""} - ${addr.pinCode || ""}`.replace(/^,\s*/, "");
  drawText(MARGIN_X, y, streetLines[1] || cityLine, { font: "F1", size: 9.5 });
  drawText(340, y, `Payment: ${order?.payment ? "Paid" : "Pending"}`, { font: "F2", size: 9.5 });

  if (streetLines[1]) {
    y -= 14;
    drawText(MARGIN_X, y, cityLine, { font: "F1", size: 9.5 });
  }

  y -= 14;
  drawText(MARGIN_X, y, `${addr.country || "India"} | Ph: ${addr.phoneNumber || addr.phone || "-"}`, {
    font: "F1",
    size: 9.5,
  });
  if (addr.email) {
    y -= 14;
    drawText(MARGIN_X, y, `Email: ${addr.email}`, { font: "F1", size: 9, color: "0.42 0.45 0.50" });
  }

  y -= 18;
  drawLine(MARGIN_X, y, RIGHT_X, y);
  y -= 16;

  // --- ITEMS TABLE ---
  y = drawTableHeader(y);

  const items = Array.isArray(order?.items) ? order.items : [];
  let itemsSubtotal = 0;

  items.forEach((item, index) => {
    const qty = Number(item.quantity || 1);
    const unitPrice = Number(item.price || 0);
    const lineTotal = qty * unitPrice;
    itemsSubtotal += lineTotal;

    const nameLines = wrapLine(item.name || "Product", 36);
    const rowHeight = Math.max(20, nameLines.length * 13 + 8);

    if (y - rowHeight < 120) {
      pushPage();
      y = PAGE_HEIGHT - 55;
      y = drawTableHeader(y);
    }

    drawText(MARGIN_X + 8, y, String(index + 1), { font: "F1", size: 9.5 });
    nameLines.forEach((line, lineIdx) => {
      drawText(MARGIN_X + 30, y - lineIdx * 13, line, { font: "F1", size: 9.5 });
    });
    drawText(340, y, String(item.size || "-"), { font: "F1", size: 9.5 });
    drawText(395, y, String(qty), { font: "F1", size: 9.5 });
    drawText(445, y, formatCurrency(unitPrice, currency), { font: "F1", size: 9.5 });
    drawText(505, y, formatCurrency(lineTotal, currency), { font: "F2", size: 9.5 });

    y -= rowHeight;
    drawLine(MARGIN_X, y + 4, RIGHT_X, y + 4, "0.92 0.94 0.96", 0.5);
    y -= 6;
  });

  if (y < 140) {
    pushPage();
    y = PAGE_HEIGHT - 60;
  }

  // --- TOTALS BREAKDOWN ---
  const totalAmount = Number(order?.amount || itemsSubtotal);
  const deliveryFee = Math.max(0, totalAmount - itemsSubtotal);

  y -= 10;
  drawText(380, y, "Items Subtotal:", { font: "F1", size: 10, color: "0.42 0.45 0.50" });
  drawRightText(RIGHT_X, y, formatCurrency(itemsSubtotal, currency), { font: "F1", size: 10 });

  y -= 16;
  drawText(380, y, "Delivery Fee:", { font: "F1", size: 10, color: "0.42 0.45 0.50" });
  drawRightText(RIGHT_X, y, formatCurrency(deliveryFee, currency), { font: "F1", size: 10 });

  y -= 12;
  drawLine(380, y, RIGHT_X, y, "0.75 0.78 0.82", 0.8);
  y -= 18;

  drawRect(374, y - 6, RIGHT_X - 374, 24, "0.93 0.95 0.97");
  drawText(382, y + 2, "GRAND TOTAL:", { font: "F2", size: 11 });
  drawRightText(RIGHT_X - 6, y + 2, formatCurrency(totalAmount, currency), {
    font: "F2",
    size: 11,
  });

  // --- FOOTER ---
  drawLine(MARGIN_X, 68, RIGHT_X, 68);
  drawText(
    MARGIN_X,
    52,
    "Thank you for shopping with oneCart! This is a computer-generated invoice.",
    { font: "F1", size: 8.5, color: "0.42 0.45 0.50" }
  );

  pushPage();

  // --- ASSEMBLE PDF OBJECTS & XREF ---
  // Objects: 1=Catalog, 2=Pages, 3=Font F1, 4=Font F2, then per page (Page obj + Content obj)
  const objects = [];
  const pageObjectIds = [];

  const firstPageObjId = 5;
  pages.forEach((_, idx) => {
    pageObjectIds.push(firstPageObjId + idx * 2);
  });

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`
  );
  objects.push(
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`
  );
  objects.push(
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`
  );

  const encoder = new TextEncoder();
  pages.forEach((contentStream, idx) => {
    const pageObjId = firstPageObjId + idx * 2;
    const contentObjId = pageObjId + 1;
    const streamByteLen = encoder.encode(contentStream).length;

    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${contentStream}\nendstream\nendobj\n`
    );
  });

  const chunks = [];
  let offset = 0;
  const header = "%PDF-1.4\n";
  chunks.push(header);
  offset += encoder.encode(header).length;

  const xrefOffsets = ["0000000000 65535 f \n"];
  for (const objStr of objects) {
    xrefOffsets.push(`${String(offset).padStart(10, "0")} 00000 n \n`);
    chunks.push(objStr);
    offset += encoder.encode(objStr).length;
  }

  const xrefStart = offset;
  const totalObjects = objects.length + 1;
  const xrefSection = `xref\n0 ${totalObjects}\n${xrefOffsets.join("")}`;
  const trailer = `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  chunks.push(xrefSection, trailer);
  return encoder.encode(chunks.join(""));
}

/**
 * Trigger a browser download of the order invoice PDF.
 */
export function downloadOrderInvoice(order, currency = "₹") {
  const bytes = buildInvoicePdfBytes(order, currency);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const shortId = String(order?._id || "order").slice(-8).toUpperCase();

  const link = document.createElement("a");
  link.href = url;
  link.download = `oneCart-Invoice-${shortId}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
