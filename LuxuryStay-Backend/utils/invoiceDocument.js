const fs = require("fs");
const path = require("path");

const COLORS = Object.freeze({
  midnightPurple: "#1D121F",
  blackBackground: "#0F0B10",
  darkBrown: "#2C2226",
  warmBrown: "#604B43",
  bronzeGold: "#8E6440",
  champagneGold: "#BEA595",
  warmIvory: "#E3D0C4"
});

const STATUS_COLORS = Object.freeze({
  success: "#7FA88B",
  warning: COLORS.champagneGold,
  danger: "#C0615F",
  info: COLORS.midnightPurple,
  neutral: COLORS.warmBrown
});

const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "'Helvetica Neue',Arial,Helvetica,sans-serif";

const BACKGROUND_FILE = path.join(
  __dirname,
  "..",
  "public",
  "background.webp"
);

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[char];
  });

const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

let cachedDataUri;

const getBackgroundDataUri = () => {
  if (cachedDataUri !== undefined) return cachedDataUri;

  try {
    const base64 = fs.readFileSync(BACKGROUND_FILE).toString("base64");

    cachedDataUri = `data:image/webp;base64,${base64}`;
  } catch (error) {
    cachedDataUri = "";
  }

  return cachedDataUri;
};

const getBackgroundPublicUrl = () => {
  const base = String(process.env.API_BASE_URL || "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api\/v\d+$/, "");

  return base ? `${base}/public/background.webp` : "";
};

const safeCssUrl = (url) => {
  if (!/^https?:\/\//i.test(url || "")) return "";

  return encodeURI(url).replace(
    /['"()]/g,
    (char) => `%${char.charCodeAt(0).toString(16)}`
  );
};

const getHotelTimeZone = () =>
  process.env.HOTEL_TIMEZONE || "Asia/Karachi";

const formatDate = (value, { utc = false } = {}) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  const options = { day: "2-digit", month: "short", year: "numeric" };

  try {
    return date.toLocaleDateString("en-GB", {
      ...options,
      timeZone: utc ? "UTC" : getHotelTimeZone()
    });
  } catch (error) {
    return date.toLocaleDateString("en-GB", {
      ...options,
      timeZone: "UTC"
    });
  }
};

const formatMoney = (value, currency) => {
  const amount = Number(value) || 0;

  const text = amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  return `${currency} ${text}`;
};

const STATUS_LABELS = {
  unpaid: "UNPAID",
  partially_paid: "PARTIALLY PAID",
  paid: "PAID",
  cancelled: "CANCELLED"
};

const STATUS_STYLES = {
  unpaid: { color: STATUS_COLORS.danger, border: STATUS_COLORS.danger },
  partially_paid: {
    color: STATUS_COLORS.warning,
    border: STATUS_COLORS.warning
  },
  paid: { color: STATUS_COLORS.success, border: STATUS_COLORS.success },
  cancelled: { color: COLORS.champagneGold, border: COLORS.warmBrown }
};

const METHOD_LABELS = {
  cash: "Cash",
  card: "Card",
  bank_transfer: "Bank transfer",
  online: "Online",
  other: "Other"
};

const buildInvoiceDocument = ({
  invoice,
  guest,
  reservation,
  payments = [],
  settings = {}
}) => {
  const currency =
    settings.currency || process.env.HOTEL_CURRENCY || "PKR";

  const room = reservation && reservation.room;
  const roomNumber =
    room && typeof room === "object" ? room.roomNumber : "";

  const roomCharges = Number(invoice.roomCharges) || 0;
  const cancellationFee = Number(invoice.cancellationFee) || 0;
  const serviceCharges = Number(invoice.serviceCharges) || 0;
  const tax = Number(invoice.tax) || 0;
  const discount = Number(invoice.discount) || 0;

  const lines = [];

  if (roomCharges > 0) {
    const nights = reservation && reservation.numberOfNights;
    const rate = reservation && reservation.pricePerNight;
    const label = roomNumber ? `Room ${roomNumber}` : "Room";

    if (nights && rate && round2(nights * rate) === round2(roomCharges)) {
      lines.push({
        description: `${label} accommodation (per night)`,
        quantity: nights,
        unitPrice: rate,
        amount: roomCharges
      });
    } else {
      lines.push({
        description: `${label} accommodation`,
        quantity: 1,
        unitPrice: roomCharges,
        amount: roomCharges
      });
    }
  }

  if (cancellationFee > 0) {
    lines.push({
      description: "Cancellation fee",
      quantity: 1,
      unitPrice: cancellationFee,
      amount: cancellationFee
    });
  }

  if (serviceCharges !== 0) {
    const items = Array.isArray(invoice.lineItems)
      ? invoice.lineItems
      : [];

    let itemsTotal = 0;

    items.forEach((item) => {
      itemsTotal += Number(item.amount) || 0;

      lines.push({
        description: item.description,
        quantity: item.quantity || 1,
        unitPrice: Number(item.unitPrice) || 0,
        amount: Number(item.amount) || 0
      });
    });

    const difference = round2(serviceCharges - itemsTotal);

    if (Math.abs(difference) >= 0.01) {
      lines.push({
        description: items.length
          ? "Other service charges / adjustment"
          : "Service charges",
        quantity: 1,
        unitPrice: difference,
        amount: difference
      });
    }
  }

  const subtotal = round2(roomCharges + cancellationFee + serviceCharges);

  return {
    hotel: {
      name:
        settings.hotelName ||
        process.env.HOTEL_NAME ||
        "LuxuryStay Hospitality",
      email: settings.email || "",
      phone: settings.phone || "",
      address: settings.address || ""
    },

    currency,

    invoice: {
      id: invoice._id,
      number: invoice.invoiceNumber,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      status: invoice.status,
      notes: invoice.notes || ""
    },

    guest: {
      name: guest ? guest.name : "Guest",
      email: guest ? guest.email || "" : "",
      phone: guest ? guest.phone || "" : "",
      address: guest ? guest.address || "" : ""
    },

    stay: reservation
      ? {
          reservationNumber: reservation.reservationNumber,
          roomNumber,
          checkInDate: reservation.checkInDate,
          checkOutDate: reservation.checkOutDate,
          nights: reservation.numberOfNights,
          numberOfGuests: reservation.numberOfGuests
        }
      : null,

    lines,

    totals: {
      roomCharges,
      cancellationFee,
      serviceCharges,
      subtotal,
      tax,
      discount,
      total: Number(invoice.totalAmount) || 0,
      paid: Number(invoice.paidAmount) || 0,
      due: Number(invoice.dueAmount) || 0
    },

    payments: payments.map((payment) => ({
      paymentNumber: payment.paymentNumber,
      date: payment.paymentDate,
      method: payment.paymentMethod,
      status: payment.status,
      amount: payment.amount
    }))
  };
};

/* ------------------------------------------------------------------
 | Invoice page design
 | A4 (210 x 297 mm), full bleed, background image (public/background.webp),
 | the LuxuryStay logo from the frontend, and square shapes everywhere
 | (no rounded corners, no outer border).
 | Print / PDF mode uses a flex page so the footer always sits at the bottom
 | edge. Email mode uses plain tables with inline styles.
 ------------------------------------------------------------------ */

const THEME = Object.freeze({
  base: "#0F0B10",
  panel: "rgba(244,232,222,0.07)",
  ivory: "#E3D0C4",
  highlight: "#F4E8DE",
  champagne: "#BEA595",
  bronze: "#8E6440",
  line: "rgba(190,165,149,0.2)",
  headBg: "rgba(142,100,64,0.38)",
  zebra: "rgba(244,232,222,0.04)",
  good: "#8FC4A0",
  bad: "#E5726D"
});

const STATUS_THEME = Object.freeze({
  paid: {
    color: THEME.good,
    soft: "rgba(127,168,139,0.17)",
    label: "PAID"
  },
  unpaid: {
    color: THEME.bad,
    soft: "rgba(192,97,95,0.18)",
    label: "UNPAID"
  },
  partially_paid: {
    color: THEME.champagne,
    soft: "rgba(190,165,149,0.16)",
    label: "PARTIALLY PAID"
  },
  cancelled: {
    color: "#9C8578",
    soft: "rgba(156,133,120,0.16)",
    label: "CANCELLED"
  }
});

const GOLD_BAR = `linear-gradient(90deg,${THEME.bronze},${THEME.ivory},${THEME.bronze})`;

const LOGO_FONT =
  "'Cormorant Garamond','Playfair Display',Georgia,'Times New Roman',serif";

const labelCss = `font-family:${SANS};font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${THEME.champagne};`;

/* Logo: same markup and styling as frontend/src/components/common/Logo */
const LOGO_CSS = `
    :root {
      --logo-ink: #E3D0C4; --logo-s1: #F4E8DE; --logo-s2: #BEA595;
      --logo-moon: #E3D0C4; --logo-eye: #1D121F; --logo-cheek: #8E6440;
      --logo-star: #BEA595; --logo-tagline: #BEA595; --logo-tagfill: #1D121F;
      --logo-hole: #0F0B10; --logo-tagkey: #E3D0C4;
    }
    .lg { --key-x: -6%; --key-y: 0.19em; --key-w: 0.36em; position: relative; isolation: isolate; display: inline-block; padding-top: 0.744em; padding-bottom: 0.744em; font: 500 34px/1 ${LOGO_FONT}; color: var(--logo-ink); white-space: nowrap; }
    .lg-stay { display: inline-block; padding: 0 0.1em 0.12em 0.02em; background: linear-gradient(100deg, var(--logo-s1), var(--logo-s2)); -webkit-background-clip: text; background-clip: text; color: transparent; -webkit-text-fill-color: transparent; }
    .lg-y, .lg-t { position: relative; display: inline; }
    .lg-tag { position: absolute; left: var(--key-x); top: calc(100% - var(--key-y) - 0.088em); width: var(--key-w); height: calc(var(--key-w) * 55 / 30); overflow: visible; transform-origin: 50% 12.5%; -webkit-text-fill-color: initial; animation: lg-sway 4.5s ease-in-out infinite; }
    .lg-tagback { z-index: -1; }
    .lg-tw { position: absolute; left: calc(var(--key-x) + var(--key-w) + 0.04em); top: calc(100% + 0.16em); width: 0.11em; height: 0.11em; color: var(--logo-star); -webkit-text-fill-color: initial; }
    .lg-moon { position: absolute; left: 50%; bottom: 0.8em; width: 0.46em; height: 0.46em; margin-left: -0.12em; transform: rotate(-12deg); overflow: visible; -webkit-text-fill-color: initial; }
    .lg-zz { position: absolute; left: 50%; bottom: 1.1em; width: 0.3em; height: 0.3em; margin-left: 0.36em; overflow: visible; -webkit-text-fill-color: initial; }
    @keyframes lg-sway { 0%, 100% { transform: rotate(-7deg); } 50% { transform: rotate(7deg); } }
    @media print { .lg-tag { animation: none; transform: rotate(0deg); } }`;

const LOGO_HTML = `<span class="lg" role="img" aria-label="LuxuryStay"><span>Luxury</span><span class="lg-stay">S<span class="lg-t">t<svg class="lg-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" style="fill:var(--logo-moon)"/><path d="M6.6 13.6q1.5 1.7 3 0" fill="none" stroke-width="1.1" stroke-linecap="round" style="stroke:var(--logo-eye)"/><circle cx="6.2" cy="16.6" r="1.25" opacity=".75" style="fill:var(--logo-cheek)"/></svg><svg class="lg-zz" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--logo-star)"><path d="M3 11h7l-7 8.5h7"/><path d="M14 2.5h5.5L14 9h5.5"/></g></svg></span>a<span class="lg-y">y<svg class="lg-tag lg-tagback" viewBox="0 0 30 55" aria-hidden="true"><path d="M15 1.8A4.6 5.3 0 0 1 15 12.4" fill="none" stroke-width="1.5" stroke-linecap="round" style="stroke:var(--logo-tagline)"/></svg><svg class="lg-tag" viewBox="0 0 30 55" aria-hidden="true"><path d="M15 1.8A4.6 5.3 0 0 0 15 12.4" fill="none" stroke-width="1.5" stroke-linecap="round" style="stroke:var(--logo-tagline)"/><path d="M15 12.4 24 18.4V48a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V18.4Z" stroke-width="1.6" stroke-linejoin="round" style="fill:var(--logo-tagfill);stroke:var(--logo-tagline)"/><circle cx="15" cy="20.5" r="1.7" stroke-width=".8" style="fill:var(--logo-hole);stroke:var(--logo-tagline)"/><g fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--logo-tagkey)"><circle cx="15" cy="31" r="3.6"/><path d="M15 34.6V45.5M15 40.5h4M15 44.5h3"/></g></svg><svg class="lg-tw" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 0C12.8 7.2 16.8 11.2 24 12 16.8 12.8 12.8 16.8 12 24 11.2 16.8 7.2 12.8 0 12 7.2 11.2 11.2 7.2 12 0Z"/></svg></span></span></span>`;

/* Email clients do not support inline SVG or clipped gradient text. */
const LOGO_EMAIL_HTML = `<span style="font-family:${LOGO_FONT};font-size:30px;font-weight:500;color:${THEME.highlight};">Luxury<span style="color:${THEME.champagne};">Stay</span></span>`;

const headCell = (content, align = "left") =>
  `<th align="${align}" style="padding:11px 12px;background-color:${THEME.bronze};background-color:${THEME.headBg};font-family:${SANS};font-size:10px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${THEME.highlight};text-align:${align};">${content}</th>`;

const bodyCell = (content, align = "left", extra = "") =>
  `<td align="${align}" style="padding:11px 12px;border-bottom:1px solid ${THEME.line};font-family:${SANS};font-size:12.5px;line-height:1.5;color:${THEME.ivory};text-align:${align};${align === "left" ? "" : "white-space:nowrap;"}${extra}">${content}</td>`;

const zebra = (index) =>
  index % 2 === 1 ? `background-color:${THEME.zebra};` : "";

const detailRow = (label, value) =>
  `<tr>
    <td style="padding:3px 14px 3px 0;font-family:${SANS};font-size:11.5px;color:${THEME.champagne};white-space:nowrap;">${label}</td>
    <td style="padding:3px 0;font-family:${SANS};font-size:12.5px;font-weight:600;color:${THEME.highlight};">${value}</td>
  </tr>`;

const totalRow = (label, value, color = THEME.highlight) =>
  `<tr>
    <td style="padding:6px 0;font-family:${SANS};font-size:12px;color:${THEME.champagne};">${label}</td>
    <td align="right" style="padding:6px 0;font-family:${SANS};font-size:12.5px;font-weight:600;color:${color};white-space:nowrap;">${value}</td>
  </tr>`;

const renderInvoiceHtml = (
  doc,
  { mode = "print", autoPrint = false, intro = "", backgroundUrl = "" } = {}
) => {
  const isEmail = mode === "email";

  const money = (value) => escapeHtml(formatMoney(value, doc.currency));

  const theme = STATUS_THEME[doc.invoice.status] || STATUS_THEME.cancelled;

  const hotelName = escapeHtml(doc.hotel.name);

  const lineRows = doc.lines.length
    ? doc.lines
        .map(
          (line, index) => `<tr>
            ${bodyCell(escapeHtml(line.description), "left", zebra(index))}
            ${bodyCell(escapeHtml(line.quantity), "center", zebra(index))}
            ${bodyCell(money(line.unitPrice), "right", zebra(index))}
            ${bodyCell(money(line.amount), "right", `${zebra(index)}font-weight:700;color:${THEME.highlight};`)}
          </tr>`
        )
        .join("")
    : `<tr>${bodyCell("No charges", "left", `color:${THEME.champagne};`)}${bodyCell("")}${bodyCell("")}${bodyCell("")}</tr>`;

  const paymentRows = doc.payments
    .map((payment, index) => {
      const refunded = payment.status === "refunded";

      return `<tr>
        ${bodyCell(escapeHtml(payment.paymentNumber), "left", `white-space:nowrap;${zebra(index)}`)}
        ${bodyCell(escapeHtml(formatDate(payment.date)), "left", `white-space:nowrap;${zebra(index)}`)}
        ${bodyCell(escapeHtml(METHOD_LABELS[payment.method] || payment.method), "left", `white-space:nowrap;${zebra(index)}`)}
        ${bodyCell(
          refunded ? "Refunded" : "Received",
          "left",
          `white-space:nowrap;font-weight:700;color:${refunded ? THEME.bad : THEME.good};${zebra(index)}`
        )}
        ${bodyCell(money(payment.amount), "right", `font-weight:700;color:${THEME.highlight};${zebra(index)}`)}
      </tr>`;
    })
    .join("");

  const paymentsBlock = paymentRows
    ? `<div style="${labelCss}margin:0 0 8px;">Payments</div>
       <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:22px;">
         <thead>
           <tr>
             ${headCell("Payment no.")}
             ${headCell("Date")}
             ${headCell("Method")}
             ${headCell("Status")}
             ${headCell("Amount", "right")}
           </tr>
         </thead>
         <tbody>${paymentRows}</tbody>
       </table>`
    : "";

  const guestLines = [
    `<span style="font-family:${SERIF};font-size:17px;font-weight:700;color:${THEME.highlight};">${escapeHtml(doc.guest.name)}</span>`,
    doc.guest.email ? escapeHtml(doc.guest.email) : "",
    doc.guest.phone ? escapeHtml(doc.guest.phone) : "",
    doc.guest.address ? escapeHtml(doc.guest.address) : ""
  ]
    .filter(Boolean)
    .join("<br />");

  const hotelLines = [
    doc.hotel.address ? escapeHtml(doc.hotel.address) : "",
    [doc.hotel.phone, doc.hotel.email]
      .filter(Boolean)
      .map(escapeHtml)
      .join("&nbsp;&nbsp;|&nbsp;&nbsp;")
  ]
    .filter(Boolean)
    .join("<br />");

  const detailRows = [
    detailRow("Issue date", escapeHtml(formatDate(doc.invoice.issueDate))),
    doc.invoice.dueDate
      ? detailRow("Due date", escapeHtml(formatDate(doc.invoice.dueDate)))
      : "",
    doc.stay
      ? detailRow("Reservation", escapeHtml(doc.stay.reservationNumber))
      : "",
    doc.stay && doc.stay.roomNumber
      ? detailRow("Room", escapeHtml(doc.stay.roomNumber))
      : "",
    doc.stay
      ? detailRow(
          "Check-in",
          escapeHtml(formatDate(doc.stay.checkInDate, { utc: true }))
        )
      : "",
    doc.stay
      ? detailRow(
          "Check-out",
          escapeHtml(formatDate(doc.stay.checkOutDate, { utc: true }))
        )
      : "",
    doc.stay
      ? detailRow(
          "Nights / Guests",
          `${escapeHtml(doc.stay.nights)} / ${escapeHtml(doc.stay.numberOfGuests)}`
        )
      : ""
  ].join("");

  const cancelled = doc.invoice.status === "cancelled";

  const balanceLabel = cancelled
    ? "Invoice cancelled"
    : doc.totals.due > 0
      ? "Balance due"
      : "Paid in full";

  const balance = cancelled
    ? STATUS_THEME.cancelled
    : doc.totals.due > 0
      ? doc.invoice.status === "partially_paid"
        ? STATUS_THEME.partially_paid
        : STATUS_THEME.unpaid
      : STATUS_THEME.paid;

  const introBlock = intro
    ? `<p style="font-family:${SANS};font-size:13.5px;line-height:1.7;color:${THEME.ivory};margin:0 0 20px;">${escapeHtml(intro)}</p>`
    : "";

  const notesBlock = doc.invoice.notes
    ? `<div style="margin:0 0 20px;padding:12px 16px;background-color:${THEME.panel};font-family:${SANS};font-size:12px;line-height:1.7;color:${THEME.champagne};"><span style="${labelCss}">Notes</span><br />${escapeHtml(doc.invoice.notes)}</div>`
    : "";

  /* ----------------------------- header ----------------------------- */

  const headerBlock = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:rgba(15,11,16,0.45);">
      <tr>
        <td class="pad" style="padding:24px 44px 18px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td class="col" style="vertical-align:middle;">
                <div style="${isEmail ? "" : "margin-bottom:-14px;"}">${isEmail ? LOGO_EMAIL_HTML : LOGO_HTML}</div>
                <div style="font-family:${SANS};font-size:11.5px;line-height:1.7;color:${THEME.champagne};margin-top:${isEmail ? "6px" : "2px"};">${hotelLines}</div>
              </td>
              <td class="col right" align="right" style="vertical-align:middle;white-space:nowrap;padding-left:18px;">
                <div style="font-family:${SERIF};font-size:30px;font-weight:700;letter-spacing:8px;color:${THEME.ivory};line-height:1;">INVOICE</div>
                <div style="font-family:${SANS};font-size:12.5px;letter-spacing:1px;color:${THEME.champagne};margin-top:9px;">No. ${escapeHtml(doc.invoice.number)}</div>
                <div style="display:inline-block;margin-top:11px;padding:6px 18px;border:1px solid ${theme.color};background-color:${theme.soft};font-family:${SANS};font-size:10.5px;font-weight:700;letter-spacing:2.5px;color:${theme.color};">${escapeHtml(theme.label)}</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td height="3" style="height:3px;font-size:0;line-height:0;background-color:${THEME.bronze};background-image:${GOLD_BAR};">&nbsp;</td>
      </tr>
    </table>`;

  /* ------------------------------ body ------------------------------ */

  const bodyBlock = `
    <div class="pad" style="padding:28px 44px 24px;">
      ${introBlock}

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;">
        <tr>
          <td class="col" width="48%" style="vertical-align:top;padding:16px 18px;background-color:${THEME.panel};font-family:${SANS};font-size:12.5px;line-height:1.8;color:${THEME.champagne};">
            <div style="${labelCss}margin-bottom:8px;">Billed to</div>
            ${guestLines}
          </td>
          <td class="gap" width="4%" style="font-size:0;line-height:0;">&nbsp;</td>
          <td class="col" width="48%" style="vertical-align:top;padding:16px 18px;background-color:${THEME.panel};">
            <div style="${labelCss}margin-bottom:8px;">Invoice details</div>
            <table role="presentation" cellspacing="0" cellpadding="0">${detailRows}</table>
          </td>
        </tr>
      </table>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:20px;">
        <thead>
          <tr>
            ${headCell("Description")}
            ${headCell("Qty", "center")}
            ${headCell("Unit price", "right")}
            ${headCell("Amount", "right")}
          </tr>
        </thead>
        <tbody>${lineRows}</tbody>
      </table>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;">
        <tr>
          <td class="gap"></td>
          <td class="col" width="320" style="vertical-align:top;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
              ${totalRow("Subtotal", money(doc.totals.subtotal))}
              ${totalRow("Tax", money(doc.totals.tax))}
              ${doc.totals.discount > 0 ? totalRow("Discount", `- ${money(doc.totals.discount)}`, THEME.good) : ""}
              <tr>
                <td style="padding:11px 0 6px;border-top:2px solid ${THEME.bronze};font-family:${SERIF};font-size:17px;font-weight:700;color:${THEME.highlight};">Total</td>
                <td align="right" style="padding:11px 0 6px;border-top:2px solid ${THEME.bronze};font-family:${SERIF};font-size:17px;font-weight:700;color:${THEME.highlight};white-space:nowrap;">${money(doc.totals.total)}</td>
              </tr>
              ${totalRow("Paid", money(doc.totals.paid), THEME.good)}
            </table>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:12px;background-color:${balance.soft};">
              <tr>
                <td style="padding:15px 16px;border-top:3px solid ${balance.color};font-family:${SANS};font-size:10.5px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${balance.color};">${balanceLabel}</td>
                <td align="right" style="padding:15px 16px;border-top:3px solid ${balance.color};font-family:${SERIF};font-size:22px;font-weight:700;color:${balance.color};white-space:nowrap;">${money(doc.totals.due)}</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      ${paymentsBlock}

      ${notesBlock}
    </div>`;

  /* ----------------------------- footer ----------------------------- */

  const footerBlock = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:rgba(15,11,16,0.45);">
      <tr>
        <td height="3" style="height:3px;font-size:0;line-height:0;background-color:${THEME.bronze};background-image:${GOLD_BAR};">&nbsp;</td>
      </tr>
      <tr>
        <td class="pad" align="center" style="padding:18px 44px 20px;">
          <div style="font-family:${SERIF};font-size:16px;font-weight:700;letter-spacing:1.5px;color:${THEME.ivory};">Thank you for choosing ${hotelName}</div>
          <div style="font-family:${SANS};font-size:10.5px;letter-spacing:1.5px;color:${THEME.champagne};margin-top:6px;">We look forward to welcoming you again.</div>
        </td>
      </tr>
    </table>`;

  /* ------------------------------ shell ----------------------------- */

  const script = autoPrint
    ? "<script>window.addEventListener('load', function () { window.print(); });</script>"
    : "";

  const watermark = `<div aria-hidden="true" style="position:absolute;top:46%;left:50%;transform:translate(-50%,-50%) rotate(-28deg);font-family:${SERIF};font-size:${theme.label.length > 8 ? 84 : 140}px;font-weight:700;letter-spacing:10px;white-space:nowrap;color:${theme.color};opacity:0.07;z-index:2;pointer-events:none;user-select:none;">${escapeHtml(theme.label)}</div>`;

  const sharedCss = `
    * { box-sizing: border-box; border-radius: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body { margin: 0; padding: 0; }
    @media (max-width: 640px) {
      .pad { padding-left: 18px !important; padding-right: 18px !important; }
      .col { display: block !important; width: 100% !important; padding-left: 0 !important; margin-bottom: 12px; }
      .right { text-align: left !important; margin-top: 16px; }
      .gap { display: none !important; }
    }`;

  if (isEmail) {
    const url = safeCssUrl(backgroundUrl);

    const emailBackground = `background-color:${THEME.base};${
      url
        ? `background-image:url('${url}');background-size:cover;background-position:center top;background-repeat:no-repeat;`
        : ""
    }`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <title>Invoice ${escapeHtml(doc.invoice.number)}</title>
  <style>${sharedCss}</style>
</head>
<body style="margin:0;padding:0;background-color:${THEME.base};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="${THEME.base}" style="${emailBackground}">
    <tr>
      <td align="center" style="padding:0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;">
          <tr><td>${headerBlock}</td></tr>
          <tr><td>${bodyBlock}</td></tr>
          <tr><td>${footerBlock}</td></tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  const dataUri = getBackgroundDataUri();

  const sheetBackground = `background-color: ${THEME.base};${
    dataUri
      ? ` background-image: url('${dataUri}'); background-size: cover; background-position: center top; background-repeat: no-repeat;`
      : ""
  }`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <title>Invoice ${escapeHtml(doc.invoice.number)}</title>
  <style>
    ${sharedCss}
    ${LOGO_CSS}
    @page { size: A4; margin: 0; }
    body { background: #050306; }
    .sheet {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 210mm;
      min-height: 297mm;
      margin: 18px auto;
      ${sheetBackground}
      box-shadow: 0 18px 60px rgba(0, 0, 0, 0.6);
      overflow: hidden;
    }
    .main { position: relative; flex: 1 1 auto; }
    .main > .content { position: relative; z-index: 1; }
    tr { page-break-inside: avoid; }
    @media print {
      html, body { width: 210mm; background: ${THEME.base}; }
      .sheet { width: 210mm; min-height: 296.6mm; margin: 0; box-shadow: none; }
    }
    @media (max-width: 820px) {
      body { background: ${THEME.base}; }
      .sheet { width: 100%; min-height: 100vh; margin: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    ${headerBlock}
    <div class="main">
      ${watermark}
      <div class="content">${bodyBlock}</div>
    </div>
    ${footerBlock}
  </div>
  ${script}
</body>
</html>`;
};

module.exports = {
  COLORS,
  STATUS_COLORS,
  round2,
  getBackgroundDataUri,
  getBackgroundPublicUrl,
  buildInvoiceDocument,
  renderInvoiceHtml
};