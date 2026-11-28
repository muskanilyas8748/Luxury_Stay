export const formatCurrency = (amount = 0, currency = "PKR") =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

export const formatNumber = (value = 0) => new Intl.NumberFormat("en-US").format(value);

export const formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    : "-";

export const formatDateTime = (date) =>
  date
    ? new Date(date).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

export const capitalize = (text = "") => text.charAt(0).toUpperCase() + text.slice(1);

export const truncate = (text = "", length = 120) =>
  text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;