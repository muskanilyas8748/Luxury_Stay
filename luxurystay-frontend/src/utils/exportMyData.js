import backgroundUrl from "../assets/images/background.webp";
import { formatDate, formatDateTime } from "./formatters";

/*
  Turns the data the hotel holds about a guest into two files people can read:
    - an Excel workbook (one sheet per topic, real dates and numbers)
    - a PDF report (site background image, one roomy card per record)
  No colour is declared here. Every colour is read from the theme variables in
  src/styles/variables.css at the moment a file is made, so the files always
  follow the theme.
  The Excel and PDF libraries are loaded only when a button is clicked, so
  they never slow down the rest of the app.
*/

const FALLBACK_HOTEL = "LuxuryStay Hospitality";

/* ---------- small helpers ---------- */

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const hexOf = (channels) =>
  `#${channels.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;

// Mixes a colour with white. 0 = same colour, 1 = white.
const lighten = (hex, amount) =>
  hexOf(rgb(hex).map((c) => c + (255 - c) * amount));

// Reads one CSS variable (for example --midnight-purple) and returns it as "#rrggbb".
// The browser resolves it, so any way the variable is written in variables.css works.
const cssColor = (name) => {
  try {
    const probe = document.createElement("span");
    probe.style.color = `var(${name})`;
    document.body.appendChild(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();

    const parts = value.match(/\d+(\.\d+)?/g);
    return parts && parts.length >= 3 ? hexOf(parts.slice(0, 3).map(Number)) : "#000000";
  } catch {
    return "#000000";
  }
};

// The theme colours used by the files, all taken from src/styles/variables.css.
const readTheme = () => ({
  purple: cssColor("--midnight-purple"),
  black: cssColor("--black-bg"),
  brown: cssColor("--dark-brown"),
  warmBrown: cssColor("--warm-brown"),
  bronze: cssColor("--bronze-gold"),
  champagne: cssColor("--champagne-gold"),
  ivory: cssColor("--warm-ivory"),
});

const argb = (hex) => `FF${hex.replace("#", "").toUpperCase()}`;

const pretty = (value) => {
  const text = String(value ?? "").replace(/_/g, " ").trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "-";
};

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const num = (value) => Number(value) || 0;

const roomLabel = (room) => {
  if (!room || typeof room !== "object" || !room.roomNumber) return "-";
  const type = room.roomType?.name;
  return type ? `${room.roomNumber} - ${type}` : String(room.roomNumber);
};

const FLOOR_LABELS = {
  low: "Lower floors",
  high: "Higher floors",
  quiet: "Quiet location",
};

const dayStamp = () => new Date().toISOString().slice(0, 10);

const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

/* ---------- one model, used by both files ---------- */

/*
  column.type: text | date | datetime | money | int | rating
  column.xlOnly: shown in Excel only (keeps the PDF cards short)
  section.primary: the column shown as the card title in the PDF
  section.badge:   the column shown as the small tag on the card
  section.wide:    columns that get a full-width line in the card (long text)
*/
export const buildModel = (data = {}) => {
  const currency = data.currency || "PKR";
  const account = data.account || {};
  const profile = data.guestProfile || {};
  const prefs = profile.preferences || {};

  const details = [
    ["Full name", account.name || "-"],
    ["Email", account.email || "-"],
    ["Phone", account.phone || "-"],
    ["Member since", account.createdAt ? formatDate(account.createdAt) : "-"],
    ["Address", profile.address || "-"],
    ["Nationality", profile.nationality || "-"],
    ["Bed preference", prefs.bedPreference ? pretty(prefs.bedPreference) : "-"],
    ["Room location", FLOOR_LABELS[prefs.floorPreference] || "-"],
    ["Dietary needs", prefs.dietary || "-"],
    ["Special needs", prefs.specialNeeds || "-"],
  ];

  const reservations = (data.reservations || []).map((r) => ({
    reservationNumber: r.reservationNumber || "-",
    room: roomLabel(r.room),
    checkInDate: toDate(r.checkInDate),
    checkOutDate: toDate(r.checkOutDate),
    numberOfNights: num(r.numberOfNights),
    numberOfGuests: num(r.numberOfGuests),
    totalAmount: num(r.totalAmount),
    status: pretty(r.status),
    paymentStatus: pretty(r.paymentStatus),
    couponCode: r.couponCode || "",
    discountAmount: num(r.discountAmount),
  }));

  const invoiceRows = data.invoices || [];

  const invoices = invoiceRows.map((i) => ({
    invoiceNumber: i.invoiceNumber || "-",
    reservation: i.reservation?.reservationNumber || "-",
    issueDate: toDate(i.issueDate || i.createdAt),
    totalAmount: num(i.totalAmount),
    paidAmount: num(i.paidAmount),
    dueAmount: num(i.dueAmount),
    status: pretty(i.status),
    roomCharges: num(i.roomCharges),
    serviceCharges: num(i.serviceCharges),
    tax: num(i.tax),
    discount: num(i.discount),
  }));

  const invoiceItems = invoiceRows.flatMap((i) =>
    (i.lineItems || []).map((item) => ({
      invoiceNumber: i.invoiceNumber || "-",
      description: item.description || "-",
      quantity: num(item.quantity),
      unitPrice: num(item.unitPrice),
      amount: num(item.amount),
    }))
  );

  const payments = (data.payments || []).map((p) => ({
    paymentNumber: p.paymentNumber || "-",
    invoice: p.invoice?.invoiceNumber || "-",
    reservation: p.reservation?.reservationNumber || "-",
    paymentDate: toDate(p.paymentDate || p.createdAt),
    paymentMethod: pretty(p.paymentMethod),
    amount: num(p.amount),
    status: pretty(p.status),
    transactionId: p.transactionId || "",
  }));

  const serviceRequests = (data.serviceRequests || []).map((s) => ({
    requestNumber: s.requestNumber || "-",
    serviceType: pretty(s.serviceType),
    room: roomLabel(s.room),
    requestedAt: toDate(s.requestedAt || s.createdAt),
    quantity: num(s.quantity),
    totalAmount: num(s.totalAmount),
    status: pretty(s.status),
  }));

  const maintenance = (data.maintenanceRequests || []).map((m) => ({
    requestNumber: m.requestNumber || "-",
    title: m.title || "-",
    room: roomLabel(m.room),
    category: pretty(m.category),
    priority: pretty(m.priority),
    reportedAt: toDate(m.reportedAt || m.createdAt),
    status: pretty(m.status),
  }));

  const feedback = (data.feedback || []).map((f) => ({
    createdAt: toDate(f.createdAt),
    reservation: f.reservation?.reservationNumber || "-",
    category: pretty(f.category),
    rating: num(f.rating),
    title: f.title || "-",
    comment: f.comment || "-",
    status: pretty(f.status),
    response: f.response || "",
  }));

  const sections = [
    {
      key: "reservations",
      title: "Reservations",
      tab: "Reservations",
      primary: "reservationNumber",
      badge: "status",
      rows: reservations,
      columns: [
        { key: "reservationNumber", header: "Booking no.", width: 18 },
        { key: "room", header: "Room", width: 22 },
        { key: "checkInDate", header: "Check-in", type: "date", width: 14 },
        { key: "checkOutDate", header: "Check-out", type: "date", width: 14 },
        { key: "numberOfNights", header: "Nights", type: "int", width: 9 },
        { key: "numberOfGuests", header: "Guests", type: "int", width: 9 },
        { key: "totalAmount", header: "Total", type: "money", width: 16 },
        { key: "status", header: "Booking status", width: 16 },
        { key: "paymentStatus", header: "Payment", width: 16 },
        { key: "couponCode", header: "Promo code", width: 16, xlOnly: true },
        { key: "discountAmount", header: "Discount", type: "money", width: 14, xlOnly: true },
      ],
    },
    {
      key: "invoices",
      title: "Invoices",
      tab: "Invoices",
      primary: "invoiceNumber",
      badge: "status",
      rows: invoices,
      columns: [
        { key: "invoiceNumber", header: "Invoice no.", width: 18 },
        { key: "reservation", header: "Booking no.", width: 18 },
        { key: "issueDate", header: "Issued", type: "date", width: 14 },
        { key: "totalAmount", header: "Total", type: "money", width: 16 },
        { key: "paidAmount", header: "Paid", type: "money", width: 16 },
        { key: "dueAmount", header: "Due", type: "money", width: 16 },
        { key: "status", header: "Status", width: 16 },
        { key: "roomCharges", header: "Room charges", type: "money", width: 16, xlOnly: true },
        { key: "serviceCharges", header: "Service charges", type: "money", width: 16, xlOnly: true },
        { key: "tax", header: "Tax", type: "money", width: 14, xlOnly: true },
        { key: "discount", header: "Discount", type: "money", width: 14, xlOnly: true },
      ],
    },
    {
      key: "invoiceItems",
      title: "Invoice items",
      tab: "Invoice Items",
      xlOnly: true,
      rows: invoiceItems,
      columns: [
        { key: "invoiceNumber", header: "Invoice no.", width: 18 },
        { key: "description", header: "Description", width: 44, wrap: true },
        { key: "quantity", header: "Qty", type: "int", width: 8 },
        { key: "unitPrice", header: "Unit price", type: "money", width: 16 },
        { key: "amount", header: "Amount", type: "money", width: 16 },
      ],
    },
    {
      key: "payments",
      title: "Payments",
      tab: "Payments",
      primary: "paymentNumber",
      badge: "status",
      rows: payments,
      columns: [
        { key: "paymentNumber", header: "Payment no.", width: 18 },
        { key: "invoice", header: "Invoice no.", width: 18 },
        { key: "paymentDate", header: "Date", type: "datetime", width: 20 },
        { key: "paymentMethod", header: "Method", width: 16 },
        { key: "amount", header: "Amount", type: "money", width: 16 },
        { key: "status", header: "Status", width: 14 },
        { key: "reservation", header: "Booking no.", width: 18, xlOnly: true },
        { key: "transactionId", header: "Transaction id", width: 22, xlOnly: true },
      ],
    },
    {
      key: "serviceRequests",
      title: "Service requests",
      tab: "Service Requests",
      primary: "requestNumber",
      badge: "status",
      rows: serviceRequests,
      columns: [
        { key: "requestNumber", header: "Request no.", width: 18 },
        { key: "serviceType", header: "Service", width: 20 },
        { key: "room", header: "Room", width: 22 },
        { key: "requestedAt", header: "Requested", type: "datetime", width: 20 },
        { key: "quantity", header: "Qty", type: "int", width: 8 },
        { key: "totalAmount", header: "Amount", type: "money", width: 16 },
        { key: "status", header: "Status", width: 16 },
      ],
    },
    {
      key: "maintenance",
      title: "Maintenance requests",
      tab: "Maintenance",
      primary: "requestNumber",
      badge: "status",
      wide: ["title"],
      rows: maintenance,
      columns: [
        { key: "requestNumber", header: "Request no.", width: 18 },
        { key: "title", header: "Issue", width: 30, wrap: true },
        { key: "room", header: "Room", width: 22 },
        { key: "category", header: "Category", width: 16 },
        { key: "priority", header: "Priority", width: 12 },
        { key: "reportedAt", header: "Reported", type: "datetime", width: 20 },
        { key: "status", header: "Status", width: 16 },
      ],
    },
    {
      key: "feedback",
      title: "Feedback",
      tab: "Feedback",
      primary: "title",
      badge: "status",
      wide: ["comment"],
      rows: feedback,
      columns: [
        { key: "createdAt", header: "Date", type: "date", width: 14 },
        { key: "category", header: "Category", width: 16 },
        { key: "rating", header: "Rating", type: "rating", width: 10 },
        { key: "title", header: "Title", width: 26, wrap: true },
        { key: "comment", header: "Comment", width: 46, wrap: true },
        { key: "status", header: "Status", width: 14 },
        { key: "reservation", header: "Booking no.", width: 18, xlOnly: true },
        { key: "response", header: "Hotel reply", width: 40, wrap: true, xlOnly: true },
      ],
    },
  ];

  const liveInvoices = invoices.filter((i) => i.status.toLowerCase() !== "cancelled");

  const totals = [
    ["Total invoiced", liveInvoices.reduce((sum, i) => sum + i.totalAmount, 0)],
    ["Total paid", liveInvoices.reduce((sum, i) => sum + i.paidAmount, 0)],
    ["Amount still due", liveInvoices.reduce((sum, i) => sum + i.dueAmount, 0)],
  ];

  return {
    hotel: data.hotelName || FALLBACK_HOTEL,
    currency,
    generatedAt: toDate(data.exportedAt) || new Date(),
    details,
    totals,
    sections,
  };
};

const money = (value, currency) =>
  `${currency} ${Math.round(num(value)).toLocaleString("en-US")}`;

/* ---------- EXCEL ---------- */

export const downloadMyDataExcel = async (data) => {
  const model = buildModel(data);
  const ExcelJS = (await import("exceljs")).default;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = model.hotel;
  workbook.created = new Date();

  const theme = readTheme();

  const ink = argb(theme.black);
  const head = argb(theme.brown);
  const purple = argb(theme.purple);
  const gold = argb(theme.bronze);
  const light = argb(theme.ivory);
  const soft = argb(theme.champagne);
  const zebra = argb(lighten(theme.ivory, 0.6));

  const line = { style: "thin", color: { argb: soft } };
  const box = { top: line, left: line, bottom: line, right: line };

  const moneyFormat = `"${model.currency}" #,##0.00`;
  const FORMATS = {
    date: "dd mmm yyyy",
    datetime: "dd mmm yyyy hh:mm",
    money: moneyFormat,
    int: "0",
    rating: "0",
  };

  /* ----- Summary sheet ----- */
  const summary = workbook.addWorksheet("Summary", {
    views: [{ showGridLines: false }],
    properties: { tabColor: { argb: gold } },
  });
  summary.columns = [{ width: 42 }, { width: 72 }];

  const banner = (text, size, fillColor, color, height, bold = true) => {
    const row = summary.addRow([text]);
    summary.mergeCells(row.number, 1, row.number, 2);
    const cell = summary.getCell(row.number, 1);
    cell.font = { name: "Calibri", size, bold, color: { argb: color } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillColor } };
    cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    row.height = height;
  };

  const spacer = (height = 14) => {
    summary.addRow([]).height = height;
  };

  banner(model.hotel, 28, purple, light, 68);
  banner("My personal data report", 16, purple, soft, 34);
  banner(`Generated on ${formatDateTime(model.generatedAt)}`, 11, purple, soft, 30, false);

  const accent = summary.addRow([""]);
  summary.mergeCells(accent.number, 1, accent.number, 2);
  summary.getCell(accent.number, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: gold } };
  accent.height = 6;

  spacer(20);

  const sectionBar = (text) => {
    const row = summary.addRow([text]);
    summary.mergeCells(row.number, 1, row.number, 2);
    const cell = summary.getCell(row.number, 1);
    cell.font = { name: "Calibri", size: 14, bold: true, color: { argb: light } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: gold } };
    cell.alignment = { vertical: "middle", indent: 1 };
    row.height = 36;
  };

  const pairRow = (label, value, index) => {
    const row = summary.addRow([label, value]);
    row.height = 34;
    row.eachCell((cell, col) => {
      cell.border = box;
      cell.alignment = { vertical: "middle", wrapText: true, indent: 1, horizontal: "left" };
      if (index % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
      }
      if (col === 1) cell.font = { name: "Calibri", size: 12, bold: true, color: { argb: head } };
      else cell.font = { name: "Calibri", size: 12, color: { argb: ink } };
    });
    return row;
  };

  sectionBar("Your details");
  model.details.forEach(([label, value], i) => pairRow(label, value, i));
  spacer(20);

  sectionBar("Your payments");
  model.totals.forEach(([label, value], i) => {
    const row = pairRow(label, value, i);
    const cell = row.getCell(2);
    cell.numFmt = moneyFormat;
    cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  });
  spacer(20);

  sectionBar("What is in this file");
  model.sections
    .filter((s) => s.rows.length)
    .forEach((s, i) => {
      const row = pairRow(s.title, s.rows.length, i);
      row.getCell(2).alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    });

  /* ----- one sheet per topic ----- */
  model.sections.forEach((section) => {
    if (!section.rows.length) return;

    const sheet = workbook.addWorksheet(section.tab, {
      views: [{ state: "frozen", ySplit: 1, showGridLines: false }],
      properties: { tabColor: { argb: soft } },
    });

    sheet.columns = section.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: Math.round((c.width || 16) * 1.3),
    }));

    const headerRow = sheet.getRow(1);
    headerRow.height = 42;
    headerRow.eachCell((cell) => {
      cell.font = { name: "Calibri", size: 12, bold: true, color: { argb: light } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: purple } };
      cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      cell.border = box;
    });

    section.rows.forEach((item, index) => {
      const row = sheet.addRow(item);
      row.height = 38;

      section.columns.forEach((c, i) => {
        const cell = row.getCell(i + 1);
        const right = c.type === "money" || c.type === "int";

        cell.font = { name: "Calibri", size: 12, color: { argb: ink } };
        cell.border = box;
        cell.alignment = {
          vertical: "middle",
          horizontal: right ? "right" : c.type === "rating" ? "center" : "left",
          wrapText: Boolean(c.wrap),
          indent: right || c.type === "rating" ? 0 : 1,
        };

        if (FORMATS[c.type]) cell.numFmt = FORMATS[c.type];
        if (index % 2 === 1) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
        }
      });
    });

    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: section.columns.length },
    };
  });

  const buffer = await workbook.xlsx.writeBuffer();

  saveBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `LuxuryStay-My-Data-${dayStamp()}.xlsx`
  );
};

/* ---------- PDF ---------- */

// The standard PDF fonts cannot draw every script (for example Urdu or emoji).
// Such characters become "?" in the PDF. The Excel file keeps them as written.
const pdfText = (value) =>
  String(value ?? "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\u00A0-\u00FF\n]/g, "?");

const pdfCell = (column, value, currency) => {
  switch (column.type) {
    case "date":
      return value ? formatDate(value) : "-";
    case "datetime":
      return value ? formatDateTime(value) : "-";
    case "money":
      return money(value, currency);
    case "rating":
      return value ? `${value} / 5` : "-";
    case "int":
      return String(value ?? 0);
    default:
      return pdfText(value === "" || value == null ? "-" : value);
  }
};

// Loads src/assets/images/background.webp, crops it to the shape of an A4 page
// ("cover", like CSS background-size: cover) and returns it as a JPEG data URL.
// jsPDF cannot read WEBP directly, so the browser converts it first.
const loadPdfBackground = async (pageW, pageH) => {
  try {
    const image = new Image();
    image.src = backgroundUrl;
    await image.decode();

    const ratio = pageW / pageH;
    let sw = image.naturalWidth;
    let sh = sw / ratio;

    if (sh > image.naturalHeight) {
      sh = image.naturalHeight;
      sw = sh * ratio;
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);

    canvas
      .getContext("2d")
      .drawImage(
        image,
        (image.naturalWidth - sw) / 2,
        (image.naturalHeight - sh) / 2,
        sw,
        sh,
        0,
        0,
        canvas.width,
        canvas.height
      );

    return canvas.toDataURL("image/jpeg", 0.88);
  } catch {
    return null;
  }
};

export const downloadMyDataPdf = async (data) => {
  const model = buildModel(data);

  const [{ jsPDF }, tableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = tableModule.default || tableModule.autoTable;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const left = 20;
  const right = 20;
  const contentW = pageW - left - right;

  // The page is dark (background.webp), so text is light.
  const theme = readTheme();
  const panel = rgb(lighten(theme.purple, 0.04));
  const zebra = rgb(lighten(theme.purple, 0.1));
  const lines = rgb(theme.warmBrown);
  const gold = rgb(theme.bronze);
  const soft = rgb(theme.champagne);
  const ivory = rgb(theme.ivory);

  const background = await loadPdfBackground(pageW, pageH);

  /* ----- a square panel that lets the background show through a little ----- */
  const glassRect = (x, top, w, h) => {
    doc.setGState(new doc.GState({ opacity: 0.82 }));
    doc.setFillColor(...panel);
    doc.rect(x, top, w, h, "F");
    doc.setGState(new doc.GState({ opacity: 1 }));
    doc.setDrawColor(...lines);
    doc.setLineWidth(0.25);
    doc.rect(x, top, w, h, "S");
  };

  /* ----- page background + square gold frame (painted once per page) ----- */
  const painted = new Set();

  const paintPage = () => {
    const pageNumber = doc.internal.getCurrentPageInfo().pageNumber;
    if (painted.has(pageNumber)) return;
    painted.add(pageNumber);

    if (background) {
      doc.addImage(background, "JPEG", 0, 0, pageW, pageH, "luxury-background", "FAST");
    } else {
      doc.setFillColor(...rgb(theme.purple));
      doc.rect(0, 0, pageW, pageH, "F");
    }

    const inset = 8;
    doc.setDrawColor(...lines);
    doc.setLineWidth(0.3);
    doc.rect(inset, inset, pageW - inset * 2, pageH - inset * 2, "S");

    doc.setDrawColor(...gold);
    doc.setLineWidth(1);
    const arm = 14;
    [
      [inset, inset, 1, 1],
      [pageW - inset, inset, -1, 1],
      [inset, pageH - inset, 1, -1],
      [pageW - inset, pageH - inset, -1, -1],
    ].forEach(([px, py, dx, dy]) => {
      doc.line(px, py, px + dx * arm, py);
      doc.line(px, py, px, py + dy * arm);
    });
  };

  paintPage();

  /* ----- title block ----- */
  doc.setTextColor(...ivory);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(28);
  doc.text(pdfText(model.hotel), left, 32);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(14);
  doc.setTextColor(...soft);
  doc.text("My personal data report", left, 42);

  doc.setFontSize(10);
  doc.text(`Generated on ${formatDateTime(model.generatedAt)}`, left, 49);

  doc.setFillColor(...gold);
  doc.rect(left, 55, 40, 1.4, "F");
  doc.setFillColor(...lines);
  doc.rect(left + 40, 55.5, contentW - 40, 0.3, "F");

  let y = 68;

  doc.setTextColor(...ivory);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  const intro = doc.splitTextToSize(
    "This report lists the personal information, bookings, invoices and requests that the hotel keeps about you. Keep it somewhere safe, because it contains personal details.",
    contentW
  );
  doc.text(intro, left, y);
  y += intro.length * 6 + 16;

  const newPage = () => {
    doc.addPage();
    paintPage();
    y = 26;
  };

  const ensureSpace = (needed) => {
    if (y + needed > pageH - 30) newPage();
  };

  const heading = (text, count) => {
    ensureSpace(46);

    doc.setFillColor(...gold);
    doc.rect(left, y - 5, 5, 5, "F");

    doc.setTextColor(...ivory);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(text, left + 11, y);

    if (count != null) {
      const badgeW = 13;
      const badgeX = left + contentW - badgeW;
      doc.setFillColor(...gold);
      doc.rect(badgeX, y - 6.4, badgeW, 7.6, "F");
      doc.setFontSize(10);
      doc.text(String(count), badgeX + badgeW / 2, y - 0.9, { align: "center" });
    }

    y += 5;
    doc.setFillColor(...lines);
    doc.rect(left, y, contentW, 0.3, "F");
    y += 9;
  };

  const countOf = (key) => model.sections.find((s) => s.key === key)?.rows.length || 0;

  /* ----- at a glance: four square cards ----- */
  heading("At a glance");

  const glance = [
    ["Bookings", countOf("reservations")],
    ["Invoices", countOf("invoices")],
    ["Payments", countOf("payments")],
    ["Requests", countOf("serviceRequests") + countOf("maintenance")],
  ];

  const glanceGap = 6;
  const glanceW = (contentW - glanceGap * 3) / 4;
  const glanceH = 30;

  glance.forEach(([label, value], i) => {
    const x = left + i * (glanceW + glanceGap);

    glassRect(x, y, glanceW, glanceH);
    doc.setFillColor(...gold);
    doc.rect(x, y, glanceW, 1.6, "F");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...soft);
    doc.text(label.toUpperCase(), x + 6, y + 11);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(...ivory);
    doc.text(String(value), x + 6, y + 24);
  });

  y += glanceH + 20;

  /* ----- details ----- */
  heading("Your details");
  autoTable(doc, {
    startY: y,
    theme: "grid",
    margin: { top: 26, left, right, bottom: 30 },
    willDrawPage: paintPage,
    styles: {
      font: "helvetica",
      fontSize: 10.5,
      cellPadding: { top: 5, right: 5, bottom: 5, left: 5 },
      textColor: ivory,
      fillColor: false,
      lineColor: lines,
      lineWidth: 0.2,
      overflow: "linebreak",
      valign: "middle",
    },
    alternateRowStyles: { fillColor: zebra },
    body: model.details.map(([label, value]) => [label, pdfText(value)]),
    columnStyles: {
      0: { cellWidth: 52, fontStyle: "bold", textColor: soft },
    },
  });
  y = (doc.lastAutoTable?.finalY ?? y + 12) + 18;

  /* ----- payments overview: three square cards ----- */
  heading("Your payments");
  ensureSpace(40);

  const payGap = 6;
  const payW = (contentW - payGap * 2) / 3;
  const payH = 32;

  model.totals.forEach(([label, value], i) => {
    const x = left + i * (payW + payGap);

    glassRect(x, y, payW, payH);
    doc.setFillColor(...gold);
    doc.rect(x, y, payW, 1.6, "F");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...soft);
    doc.text(label.toUpperCase(), x + 6, y + 12);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(...ivory);
    doc.text(money(value, model.currency), x + 6, y + 23.5);
  });

  y += payH + 22;

  /* ----- one roomy card per record (no cramped tables) ----- */
  const drawRecord = (section, row) => {
    const pad = 8;
    const inner = contentW - pad * 2;
    const colW = inner / 3;
    const headH = 15;

    const fields = section.columns.filter(
      (c) => !c.xlOnly && c.key !== section.primary && c.key !== section.badge
    );
    const wideKeys = section.wide || [];
    const small = fields.filter((c) => !wideKeys.includes(c.key));
    const wide = fields.filter((c) => wideKeys.includes(c.key));

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);

    // measure the small fields, three to a row
    const gridRows = [];
    for (let i = 0; i < small.length; i += 3) {
      const cells = small.slice(i, i + 3).map((c) => ({
        label: c.header,
        lines: doc
          .splitTextToSize(pdfCell(c, row[c.key], model.currency), colW - 6)
          .slice(0, 2),
      }));
      const tallest = Math.max(...cells.map((cell) => cell.lines.length));
      gridRows.push({ cells, h: 5 + tallest * 5.2 + 6 });
    }

    // measure the long text fields (one full-width block each)
    const wideBlocks = wide.map((c) => {
      const text = pdfCell(c, row[c.key], model.currency);
      const short = text.length > 600 ? `${text.slice(0, 597)}...` : text;
      const textLines = doc.splitTextToSize(short, inner);
      return { label: c.header, lines: textLines, h: 5 + textLines.length * 5.2 + 6 };
    });

    const bodyH =
      gridRows.reduce((sum, r) => sum + r.h, 0) +
      wideBlocks.reduce((sum, b) => sum + b.h, 0);
    const cardH = headH + 4 + bodyH + 2;

    ensureSpace(cardH + 8);

    glassRect(left, y, contentW, cardH);
    doc.setFillColor(...gold);
    doc.rect(left, y, 2, cardH, "F");

    // title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    doc.setTextColor(...ivory);
    doc.text(pdfCell({}, row[section.primary], model.currency), left + pad, y + 10);

    // tag (status)
    if (section.badge) {
      const tag = pdfText(row[section.badge]).toUpperCase();
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      const tagW = doc.getTextWidth(tag) + 9;
      const tagX = left + contentW - pad - tagW;
      doc.setFillColor(...gold);
      doc.rect(tagX, y + 4.6, tagW, 7, "F");
      doc.setTextColor(...ivory);
      doc.text(tag, tagX + 4.5, y + 9.4);
    }

    doc.setFillColor(...lines);
    doc.rect(left + pad, y + headH, inner, 0.25, "F");

    let cursor = y + headH + 4;

    gridRows.forEach((r) => {
      r.cells.forEach((cell, i) => {
        const x = left + pad + i * colW;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(...soft);
        doc.text(cell.label.toUpperCase(), x, cursor + 3);

        doc.setFontSize(10.5);
        doc.setTextColor(...ivory);
        cell.lines.forEach((line, n) => doc.text(line, x, cursor + 9 + n * 5.2));
      });
      cursor += r.h;
    });

    wideBlocks.forEach((block) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...soft);
      doc.text(block.label.toUpperCase(), left + pad, cursor + 3);

      doc.setFontSize(10.5);
      doc.setTextColor(...ivory);
      block.lines.forEach((line, n) => doc.text(line, left + pad, cursor + 9 + n * 5.2));
      cursor += block.h;
    });

    y += cardH + 8;
  };

  model.sections
    .filter((s) => !s.xlOnly)
    .forEach((section) => {
      heading(section.title, section.rows.length);

      if (!section.rows.length) {
        glassRect(left, y, contentW, 24);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(11);
        doc.setTextColor(...soft);
        doc.text("Nothing to show here yet.", left + 8, y + 14.5);
        y += 24 + 18;
        return;
      }

      section.rows.forEach((row) => drawRecord(section, row));
      y += 12;
    });

  /* ----- footer on every page ----- */
  const pages = doc.getNumberOfPages();

  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFillColor(...gold);
    doc.rect(left, pageH - 21, contentW, 0.4, "F");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...soft);
    doc.text(`${pdfText(model.hotel)}  |  Confidential personal data`, left, pageH - 14);
    doc.text(`Page ${page} of ${pages}`, pageW - right, pageH - 14, { align: "right" });
  }

  saveBlob(doc.output("blob"), `LuxuryStay-My-Data-${dayStamp()}.pdf`);
};